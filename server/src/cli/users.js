/**
 * Konten der Redaktion auf der Kommandozeile verwalten.
 *
 *   npm run user:add -- --master name       Master-Administrator (alle Rechte)
 *   npm run user:add -- --admin anna        Admin anlegen (Passwort wird abgefragt)
 *   npm run user:add -- max                 Redakteur anlegen
 *   npm run user:add -- --generate max      mit zufaelligem Passwort (wird einmal angezeigt)
 *   npm run user:list                       alle Konten
 *   npm run user:passwd -- anna             Passwort neu setzen (beendet alle Sitzungen)
 *   npm run user:disable -- max             Konto sperren
 *   npm run 2fa:reset -- anna               Authenticator-App zuruecksetzen (Notzugang,
 *                                           z. B. Handy verloren); beim naechsten Login
 *                                           mit dem Sicherheitspasswort neu einrichten
 *
 * Das erste Master-Konto laesst sich nur hier anlegen - bewusst nicht ueber
 * das Web, damit niemand eine frisch aufgesetzte Instanz "uebernehmen" kann.
 */
const crypto = require("crypto");
const readline = require("readline");
const { db } = require("../db");
const auth = require("../auth");
const secondFactor = require("../second-factor");

const args = process.argv.slice(2);
const command = args.shift();
const flags = new Set(args.filter((a) => a.startsWith("--")));
const [username] = args.filter((a) => !a.startsWith("--"));

/** Passwort verdeckt von der Konsole lesen. */
const askHidden = (question) =>
  new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("Keine interaktive Konsole. Mit --generate ein zufälliges Passwort erzeugen."));
      return;
    }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (text) => {
      if (text.includes(question)) process.stdout.write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });

const choosePassword = async () => {
  if (flags.has("--generate")) {
    const password = crypto.randomBytes(18).toString("base64url");
    console.log(`Erzeugtes Passwort (wird nur jetzt angezeigt): ${password}`);
    return password;
  }
  const first = await askHidden(`Passwort (mind. ${auth.MIN_PASSWORD_LENGTH} Zeichen): `);
  const second = await askHidden("Passwort wiederholen: ");
  if (first !== second) throw new Error("Die Passwörter stimmen nicht überein.");
  return first;
};

const findByName = (name) => db.prepare("SELECT id FROM users WHERE username = ?").get(name);

const main = async () => {
  switch (command) {
    case "add": {
      if (!username) throw new Error("Benutzername fehlt.");
      const user = await auth.createUser({
        username,
        password: await choosePassword(),
        role: flags.has("--master") ? "master" : flags.has("--admin") ? "admin" : "editor",
      });
      console.log(`Konto angelegt: ${user.username} (${user.role})`);
      break;
    }
    case "list":
      console.table(auth.listUsers().map((user) => ({
        ...user,
        app: secondFactor.hasTotp(user.id) ? "ja" : "nein",
        backup_codes: secondFactor.backupCodesLeft(user.id),
      })));
      break;
    case "reset-2fa": {
      const row = findByName(username);
      if (!row) throw new Error("Konto nicht gefunden.");
      secondFactor.resetFor(row.id);
      auth.revokeSessionsOf(row.id);
      console.log("Authenticator-App und Backup-Codes entfernt, alle Sitzungen beendet.");
      console.log(secondFactor.isConfigured()
        ? "Beim nächsten Login wird die App mit dem Sicherheitspasswort neu eingerichtet."
        : "WARNUNG: Kein Sicherheitspasswort eingerichtet - zuerst npm run 2fa:set, sonst ist keine Anmeldung möglich.");
      break;
    }
    case "passwd": {
      const row = findByName(username);
      if (!row) throw new Error("Konto nicht gefunden.");
      await auth.updateUser(row.id, { password: await choosePassword() });
      console.log("Passwort geändert, alle Sitzungen des Kontos beendet.");
      break;
    }
    case "disable": {
      const row = findByName(username);
      if (!row) throw new Error("Konto nicht gefunden.");
      await auth.updateUser(row.id, { active: false });
      console.log("Konto gesperrt, alle Sitzungen beendet.");
      break;
    }
    default:
      console.log("Befehle: add [--admin] [--generate] <name> | list | passwd <name> | disable <name> | reset-2fa <name>");
  }
};

main().catch((error) => {
  console.error(`Fehler: ${error.message}`);
  process.exit(1);
});
