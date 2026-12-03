#!/usr/bin/env bash
# Einmalige Einrichtung eines frischen Ubuntu-Servers (24.04 LTS) fuer die Website.
#
# Vom eigenen Rechner aus starten (als root, Anmeldung per SSH-Schluessel):
#   ssh root@<server-ip> 'bash -s' < deploy/setup-server.sh
#
# Das Skript ist wiederholbar: ein zweiter Lauf aendert nichts Kaputtes.
#  - Systemupdates + automatische Sicherheitsupdates
#  - Docker + Docker Compose
#  - Benutzer "deploy" (Anmeldung mit demselben SSH-Schluessel wie root)
#  - SSH nur noch mit Schluessel, root-Anmeldung aus
#  - Firewall: nur SSH, HTTP, HTTPS; fail2ban gegen SSH-Rateversuche
#  - Ordner fuer Programm, Daten und Sicherungen; taegliche Sicherung (03:30)
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Bitte als root ausfuehren." >&2
  exit 1
fi

DEPLOY_USER=deploy
APP_DIR=/opt/ff-website
DATA_DIR=/var/lib/ff-website/data
BACKUP_DIR=/var/backups/ff-website
NODE_UID=1000 # Benutzer "node" im Backend-Container

export DEBIAN_FRONTEND=noninteractive

echo "==> Systemupdates"
apt-get update -q
apt-get upgrade -yq
apt-get install -yq docker.io docker-compose-v2 ufw fail2ban unattended-upgrades rsync sqlite3 curl

echo "==> Automatische Sicherheitsupdates"
cat >/etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF
# Neustart nach Kernel-Updates nachts automatisch (Container starten von selbst wieder).
cat >/etc/apt/apt.conf.d/52ff-reboot <<'EOF'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
EOF

echo "==> Docker"
systemctl enable --now docker

echo "==> Benutzer $DEPLOY_USER"
if ! id "$DEPLOY_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
fi
# docker: Container verwalten (reicht fuer Updates), systemd-journal: Logs lesen.
usermod -aG docker,systemd-journal "$DEPLOY_USER"
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
if [[ -s /root/.ssh/authorized_keys ]]; then
  install -m 600 -o "$DEPLOY_USER" -g "$DEPLOY_USER" /root/.ssh/authorized_keys "/home/$DEPLOY_USER/.ssh/authorized_keys"
fi

echo "==> SSH absichern"
if [[ -s "/home/$DEPLOY_USER/.ssh/authorized_keys" ]]; then
  # 00- damit diese Datei vor anderen Vorgaben (z. B. cloud-init) gilt.
  cat >/etc/ssh/sshd_config.d/00-ff-hardening.conf <<EOF
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
AllowUsers $DEPLOY_USER
EOF
  sshd -t
  # Ubuntu 24.04 startet sshd je Verbindung (Socket) - dann gilt die neue
  # Konfiguration ab der naechsten Anmeldung ohnehin.
  if systemctl is-active --quiet ssh; then systemctl reload ssh; fi
else
  echo "   WARNUNG: kein SSH-Schluessel bei root hinterlegt - SSH bleibt unveraendert," >&2
  echo "   damit du dich nicht aussperrst. Schluessel hinterlegen und Skript erneut starten." >&2
fi

echo "==> Firewall"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "==> fail2ban (SSH)"
cat >/etc/fail2ban/jail.d/ff-sshd.local <<'EOF'
[sshd]
enabled = true
maxretry = 5
bantime = 1h
EOF
systemctl enable --now fail2ban
systemctl restart fail2ban

echo "==> Ordner"
install -d -m 755 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$APP_DIR"
# Zweites, völlig getrenntes Projekt (Planspiel) - eigener Ordner, eigene Daten
install -d -m 755 -o "$DEPLOY_USER" -g "$DEPLOY_USER" /opt/planspiel
install -d -m 750 /var/lib/planspiel
install -d -m 750 -o "$NODE_UID" -g "$NODE_UID" "$DATA_DIR"
# Lesbar fuer deploy, damit pull-backup.sh die Archive abholen kann.
install -d -m 750 -o root -g "$DEPLOY_USER" "$BACKUP_DIR"

echo "==> Taegliche Sicherung (systemd-Timer)"
cat >/etc/systemd/system/ff-backup.service <<EOF
[Unit]
Description=Sicherung der Website-Daten (Datenbank, Uploads)
After=docker.service

[Service]
Type=oneshot
ExecStart=/bin/bash $APP_DIR/deploy/backup.sh
EOF
cat >/etc/systemd/system/ff-backup.timer <<'EOF'
[Unit]
Description=Taegliche Sicherung der Website-Daten

[Timer]
OnCalendar=*-*-* 03:30:00
Persistent=true
RandomizedDelaySec=10min

[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload
systemctl enable --now ff-backup.timer
# deploy darf genau diese Sicherung anstossen - sonst kein sudo.
cat >/etc/sudoers.d/ff-backup <<EOF
$DEPLOY_USER ALL=(root) NOPASSWD: /usr/bin/systemctl start ff-backup.service
EOF
chmod 440 /etc/sudoers.d/ff-backup
visudo -cf /etc/sudoers.d/ff-backup

echo
echo "Fertig. Ab jetzt anmelden mit:  ssh $DEPLOY_USER@<server-ip>"
echo "Naechster Schritt (auf dem eigenen Rechner): siehe DEPLOY.md, Abschnitt 3."
