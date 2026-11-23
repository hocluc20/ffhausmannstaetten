/**
 * Zusaetzliches Sicherheitspasswort (2FA) setzen oder aendern.
 *
 *   npm run 2fa:set               Passwort verdeckt eingeben
 *   npm run 2fa:set -- --generate zufaelliges Passwort (wird einmal angezeigt)
 *
 * Gespeichert wird nur ein Argon2id-Hash. Alternativ beim Start ueber die
 * Umgebungsvariable FF_2FA_PASSWORD (danach entfernen).
 */
const crypto = require("crypto");
const readline = require("readline");
const secondFactor = require("../second-factor");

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

const main = async () => {
  let secret;
  if (process.argv.includes("--generate")) {
    secret = crypto.randomBytes(18).toString("base64url");
    console.log(`Erzeugtes Sicherheitspasswort (wird nur jetzt angezeigt): ${secret}`);
  } else {
    secret = await askHidden(`Sicherheitspasswort (mind. ${secondFactor.MIN_LENGTH} Zeichen): `);
    if (secret !== (await askHidden("Wiederholen: "))) throw new Error("Die Eingaben stimmen nicht überein.");
  }
  await secondFactor.setSharedPassword(secret);
  console.log("Sicherheitspasswort (2FA) gespeichert. Laufende Anmeldungen wurden abgebrochen.");
};

main().catch((error) => {
  console.error(`Fehler: ${error.message}`);
  process.exit(1);
});
