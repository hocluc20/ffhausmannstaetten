/* eslint-disable no-console */
/**
 * Schneidet die freigestellten Fahrzeugbilder in public/images/nobg auf das
 * Fahrzeug zu und legt die WebP-Variante neu an.
 *
 * Die Originale hatten unterschiedlich viel transparenten Rand (beim TLFA
 * z. B. 52 px oben, 394 px unten). Dadurch standen die Fahrzeuge in der
 * Präsentation auf verschiedenen Höhen und unter jedem Bild blieb eine
 * leere Fläche. Nach dem Zuschnitt endet jedes Bild an den Rädern, das
 * Layout kann alle Fahrzeuge auf dieselbe Bodenlinie stellen.
 *
 * Mehrfaches Ausführen ist unschädlich: Bilder ohne Rand werden
 * übersprungen und nicht erneut komprimiert.
 *
 *   npm run images:trim
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const DIR = path.join(__dirname, "..", "public", "images", "nobg");

(async () => {
    const files = fs.readdirSync(DIR).filter((file) => file.endsWith(".png"));

    for (const file of files) {
        const source = path.join(DIR, file);
        const before = await sharp(source).metadata();
        const { data, info } = await sharp(source)
            .trim({ threshold: 1 })
            .png({ compressionLevel: 9, palette: true, quality: 90, effort: 10 })
            .toBuffer({ resolveWithObject: true });

        if (info.width === before.width && info.height === before.height) {
            console.log(`${file}: bereits zugeschnitten`);
            continue;
        }

        fs.writeFileSync(source, data);
        await sharp(data)
            .webp({ quality: 80, alphaQuality: 85, effort: 6 })
            .toFile(source.replace(/\.png$/, ".webp"));

        console.log(`${file}: ${info.width}x${info.height}`);
    }
})().catch((error) => {
    console.error(error);
    process.exit(1);
});
