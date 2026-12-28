# Veröffentlichen auf dem eigenen Server (netcup)

Website und Backend laufen zusammen auf einem Server unter
`https://ff-hausmannstaetten.at`:

```
Internet ──► Caddy (Container "web", Port 80/443, HTTPS automatisch)
               ├─ /wp-json, /api, /admin, /uploads, /health ──► Backend (Container "api", Node + SQLite)
               └─ alles andere ──► fertig gebaute Website (vorgerenderte Seiten)
```

- `www.ff-hausmannstaetten.at` leitet auf die Adresse ohne www um.
- Website und API liegen auf derselben Adresse: keine CORS-Freigaben, keine
  Mixed-Content-Probleme, Anmelde-Cookie mit `__Host-`-Präfix.
- Daten (Datenbank, Uploads, Original-Bilder) liegen außerhalb des
  Programmordners unter `/var/lib/ff-website/data` und überstehen jedes Update.
- Zugriffe werden nicht protokolliert (keine IP-Adressen in Logdateien), wie
  in der Datenschutzerklärung beschrieben. Ausnahme: das Sicherheitsprotokoll
  der API (Fehlversuche, Sperren, Änderungen der Redaktion) mit gekürzter
  IP-Adresse, 90 Tage (server/src/audit.js).

Alle Dateien dafür liegen in [`deploy/`](deploy/):

| Datei | Zweck |
|---|---|
| `docker-compose.yml` | die beiden Container, Datenordner, Netzwerk `ff-web` |
| `web.Dockerfile` | baut die Website und packt sie mit Caddy in ein Image |
| `caddy/Caddyfile`, `caddy/site.caddy` | HTTPS, Weiterleitungen, Caching, 404 (entspricht `public/.htaccess`) |
| `setup-server.sh` | einmalige Einrichtung eines frischen Ubuntu-Servers |
| `deploy.sh` | Update einspielen (lokal starten) |
| `push-data.sh` | einmalig die lokalen Inhalte auf den Server übertragen |
| `backup.sh` | tägliche Sicherung auf dem Server (03:30, systemd-Timer) |
| `pull-backup.sh` | Sicherungen auf den eigenen Rechner holen |
| `.env.example` | Vorlage für `deploy/.env` auf dem Server |

Das Backend-Image baut [`server/Dockerfile`](server/Dockerfile) (läuft als
Benutzer `node`, nicht als root).

---

## Ersteinrichtung

Voraussetzungen auf dem eigenen Rechner: SSH-Schlüssel (`~/.ssh/id_ed25519.pub`),
`rsync`, Node.js (für Tests vor dem Deploy).

### 1. Server bestellen und Ubuntu installieren

1. Im **netcup Customer Control Panel (CCP)** den VPS bestellen und den
   **Auftragsverarbeitungsvertrag** abschließen (Stammdaten → Auftragsverarbeitung).
2. Im **Server Control Panel (SCP)**: Medien → Image → **Ubuntu 24.04 LTS**
   installieren und dabei den eigenen **öffentlichen SSH-Schlüssel** hinterlegen.
3. IPv4- und IPv6-Adresse des Servers notieren.
4. Test: `ssh root@<server-ip>` muss ohne Passwort funktionieren.

### 2. Server einrichten

```bash
ssh root@<server-ip> 'bash -s' < deploy/setup-server.sh
```

Danach ist die Anmeldung als root gesperrt, angemeldet wird mit
`ssh deploy@<server-ip>`. (Notfallzugang: Remote-Konsole im SCP.)

Ziel für die übrigen Skripte festlegen (Datei wird nicht committet):

```bash
echo 'DEPLOY_HOST=deploy@<server-ip>' > deploy/deploy.local
```

### 3. Programm hochladen und konfigurieren

```bash
deploy/deploy.sh --upload-only
ssh deploy@<server-ip>
cd /opt/ff-website/deploy
cp .env.example .env
nano .env          # DOMAIN prüfen, ACME_EMAIL eintragen
exit
```

### 4. Inhalte übertragen

Überträgt die lokale Datenbank (Beiträge, Fahrzeuge, Mitglieder, Konten samt
2FA-Hash), die Uploads und die Original-Bilder. `server/data/initial-admin.txt`
bleibt auf dem eigenen Rechner – die Anmeldedaten sind danach dieselben wie lokal.

```bash
deploy/push-data.sh
```

Gibt es auf dem Server schon eine Datenbank, bricht das Skript ab, damit dort
gepflegte Inhalte nicht überschrieben werden (`--force` sichert sie vorher und
ersetzt sie).

### 5. DNS umstellen

Beim Domain-Anbieter von `ff-hausmannstaetten.at`:

| Name | Typ | Wert |
|---|---|---|
| `@` (die Domain selbst) | A | IPv4 des Servers |
| `@` | AAAA | IPv6 des Servers |
| `www` | A / AAAA | dieselben Adressen |

**MX-Einträge (E-Mail) und alle anderen Einträge nicht verändern.**

Optional im SCP den Reverse-DNS der IPs auf `ff-hausmannstaetten.at` setzen.

### 6. Starten

```bash
deploy/deploy.sh
```

Prüft Typen und Tests, lädt hoch, baut die Images, startet die Container und
wartet, bis `https://ff-hausmannstaetten.at` antwortet. Das Zertifikat holt
Caddy beim ersten Aufruf selbst – das klappt erst, wenn der DNS-Eintrag auf
den Server zeigt (je nach Anbieter Minuten bis Stunden).

**Ein zweites `deploy/deploy.sh` nach dem ersten erfolgreichen Start lohnt
sich:** Beim Build werden Fahrzeuge und Einsatzberichte von der API gelesen,
um für jede Seite Titel und Beschreibung für Suchmaschinen vorzurendern. Beim
allerersten Build ist die API unter der Domain noch nicht erreichbar (der
Build fällt dann sauber auf die mitgelieferten Daten zurück).

### 7. Nachher

- Anmelden unter `https://ff-hausmannstaetten.at/admin` und prüfen.
- Google Search Console: siehe [SEO.md](SEO.md).
- Netcup-Snapshots im SCP einrichten (zusätzlich zu den Sicherungen unten).
- Den Planspiel-Link in `src/config/planspiel.ts` erst auf `live` setzen,
  wenn die Plattform erreichbar ist (siehe unten).

---

## Updates

```bash
deploy/deploy.sh
```

Dauert ein paar Minuten (der Build läuft auf dem Server). Die Website ist
währenddessen erreichbar, nur der Neustart der Container dauert wenige
Sekunden. Nicht committete Änderungen werden mit ausgeliefert – das Skript
weist darauf hin.

## Sicherungen

- **Täglich 03:30** (`backup.sh`): konsistente Kopie der Datenbank in
  `data/backups/` (letzte 30) und ein Archiv aus Datenbank, Uploads und
  Original-Bildern in `/var/backups/ff-website/` (letzte 14).
- **Zweiter Ort:** regelmäßig `deploy/pull-backup.sh` auf dem eigenen Rechner
  ausführen (landet in `~/ff-website-backups`). Zusätzlich netcup-Snapshots.
- Sicherung sofort auslösen (z. B. vor größeren Änderungen):
  `ssh deploy@<server-ip> sudo systemctl start ff-backup.service`.
  Ergebnis: `journalctl -u ff-backup -n 20`, nächster Lauf: `systemctl list-timers ff-backup`.

### Wiederherstellen

```bash
ssh deploy@<server-ip>
cd /opt/ff-website/deploy
docker compose stop api
mkdir -p ~/restore && tar -xzf /var/backups/ff-website/ff-data-<datum>.tar.gz -C ~/restore
docker compose run --rm --no-deps --user root -v ~/restore:/restore:ro --entrypoint sh api -c '
  rm -f /app/data/ffhausmannstaetten.sqlite-wal /app/data/ffhausmannstaetten.sqlite-shm
  cp -a /restore/. /app/data/ && chown -R node:node /app/data'
docker compose up -d api
rm -rf ~/restore
```

## Planspiel dazunehmen

Die Planspiel-Plattform ist ein eigenes Projekt und soll unter
`https://planspiel.ff-hausmannstaetten.at` auf demselben Server laufen:

1. Ihren Container (z. B. eigenes `docker-compose.yml` in `/opt/planspiel`)
   ohne veröffentlichte Ports an das Netzwerk **`ff-web`** anschließen
   (`networks: { web: { external: true, name: ff-web } }`), Dienstname z. B.
   `planspiel`. Eine eigene Datenbank (z. B. PostgreSQL) bleibt in ihrem
   eigenen, internen Netzwerk.
2. In `deploy/caddy/Caddyfile` den vorbereiteten Block `planspiel.{$DOMAIN}`
   aktivieren und Port anpassen.
3. DNS: `planspiel` als A/AAAA-Eintrag auf denselben Server.
4. `deploy/deploy.sh`, danach `status: "live"` in `src/config/planspiel.ts`.
5. Sicherung der Planspiel-Datenbank in `backup.sh` ergänzen.

## Nützliche Befehle (auf dem Server)

```bash
cd /opt/ff-website/deploy
docker compose ps                    # Zustand der Container
docker compose logs -f --tail=100    # Logs
docker compose restart api           # Backend neu starten
docker compose exec api npm run user:list            # Konten
docker compose exec api npm run user:passwd -- <name>
docker compose exec api npm run 2fa:set
```

## Fehlersuche

| Symptom | Ursache / Lösung |
|---|---|
| `deploy.sh` meldet „antwortet (noch) nicht“ | DNS zeigt noch nicht auf den Server (`dig +short ff-hausmannstaetten.at`), oder Logs ansehen: `docker compose logs web` |
| Zertifikatsfehler im Browser | Caddy konnte noch kein Zertifikat holen – Ports 80/443 erreichbar? DNS korrekt? `docker compose logs web` |
| Seite lädt, aber keine Beiträge | `docker compose logs api`; `curl https://ff-hausmannstaetten.at/health` |
| Anmeldung in der Redaktion schlägt fehl | Nur über `https://` möglich (Cookie mit `Secure`); Uhrzeit des Servers prüfen: `timedatectl` |
| Platte voll | `docker system df`, `docker image prune -a` |
