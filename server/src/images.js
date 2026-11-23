/**
 * Bildverarbeitung beim Upload.
 *
 * Jede hochgeladene Datei wird
 *   1. anhand ihrer tatsaechlichen Bytes (Dateisignatur) erkannt - die
 *      Angaben des Browsers zu Typ und Dateiname zaehlen nicht,
 *   2. vollstaendig dekodiert und neu kodiert: manipulierte Dateien,
 *      eingebettete Skripte oder Polyglot-Dateien ueberstehen das nicht,
 *   3. von allen Metadaten befreit (EXIF inkl. GPS-Position, Kamera,
 *      Software) und nach EXIF-Ausrichtung gedreht,
 *   4. in mehreren Breiten und Formaten (AVIF, WebP, JPEG bzw. PNG mit
 *      Transparenz) abgelegt - unter zufaelligen, serverseitig erzeugten
 *      Namen.
 *
 * Das Original wird nie oeffentlich gespeichert. Eine verlustarm
 * komprimierte Masterdatei liegt ausserhalb von /uploads, damit sich die
 * Varianten spaeter mit anderen Einstellungen neu erzeugen lassen.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { DATA_DIR, UPLOAD_DIR } = require("./db");

const MASTER_DIR = process.env.FF_MASTER_DIR || path.join(DATA_DIR, "masters");
fs.mkdirSync(MASTER_DIR, { recursive: true, mode: 0o700 });

// Sharp soll den Server nicht mit Threads fluten; ein Upload nach dem anderen reicht.
sharp.concurrency(Math.max(1, Math.min(4, require("os").availableParallelism?.() ?? 2)));

/* --------------------------------------------------------------- Grenzen */

const MAX_BYTES = 25 * 1024 * 1024;
/** 60 Megapixel: deckt jede Kamera ab, verhindert "Dekompressionsbomben". */
const MAX_PIXELS = 60_000_000;
const MAX_EDGE = 12_000;

/* -------------------------------------------------------- Dateisignaturen */

const startsWith = (buffer, bytes, offset = 0) => bytes.every((byte, i) => buffer[offset + i] === byte);
const ascii = (buffer, start, end) => buffer.subarray(start, end).toString("latin1");

/**
 * Erkennt das Format anhand der ersten Bytes. Erlaubt sind nur Formate,
 * die Kameras und Handys tatsaechlich liefern und Sharp sicher dekodiert.
 */
const detectFormat = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) return null;
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (ascii(buffer, 0, 4) === "RIFF" && ascii(buffer, 8, 12) === "WEBP") return "webp";
  if (ascii(buffer, 4, 8) === "ftyp") {
    const brand = ascii(buffer, 8, 12);
    if (["avif", "avis"].includes(brand)) return "avif";
    if (["heic", "heix", "hevc", "mif1", "msf1"].includes(brand)) return "heic";
  }
  return null;
};

/* ---------------------------------------------------------------- Profile */

/**
 * Qualitaet je Verwendung. Werte bewusst nicht am Minimum: Beschriftungen
 * an Fahrzeugen, Gesichter und Ausruestungsdetails muessen erkennbar
 * bleiben. Kleine Vorschaubilder vertragen etwas mehr Kompression als die
 * grossen Ansichten, die man genau betrachtet.
 */
const PROFILES = {
  /** Einsatz- und Taetigkeitsfotos: Vorschau bis Vollbild-Galerie. */
  photo: {
    widths: [480, 960, 1600, 2560],
    quality: (width) =>
      width <= 480
        ? { avif: 52, webp: 76, jpeg: 80 }
        : width <= 960
          ? { avif: 56, webp: 80, jpeg: 82 }
          : { avif: 60, webp: 82, jpeg: 85 },
  },
  /** Freigestellte Fahrzeuge: Transparenz bleibt, Rand wird abgeschnitten. */
  vehicle: {
    widths: [640, 1200, 2000],
    trimTransparent: true,
    quality: () => ({ avif: 64, webp: 90, jpeg: 88, png: 90 }),
  },
  /** Portraits der Mannschaft: klein dargestellt, Gesichter muessen scharf sein. */
  portrait: {
    widths: [320, 640, 960],
    quality: () => ({ avif: 60, webp: 84, jpeg: 86 }),
  },
};

/** Profil aus dem Ordner der Mediathek, falls nicht ausdruecklich angegeben. */
const profileFor = (requested, folder) => {
  if (PROFILES[requested]) return requested;
  const name = String(folder || "").toLowerCase();
  if (name.includes("fahrzeug")) return "vehicle";
  if (name.includes("mannschaft") || name.includes("portrait")) return "portrait";
  return "photo";
};

class ImageError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
    this.code = "rest_upload_invalid";
  }
}

/* ------------------------------------------------------------ Verarbeitung */

const decodeOptions = { limitInputPixels: MAX_PIXELS, failOn: "error", animated: false };

/**
 * Verarbeitet einen Upload und legt alle Varianten ab.
 * Gibt die Angaben fuer die Datenbank zurueck.
 */
const processUpload = async (buffer, { profile: requested, folder } = {}) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new ImageError("Die Datei ist leer.");
  if (buffer.length > MAX_BYTES) throw new ImageError("Die Datei ist zu groß (höchstens 25 MB).", 413);

  const format = detectFormat(buffer);
  if (format === "heic") {
    throw new ImageError("HEIC-Fotos (iPhone) werden nicht unterstützt. Bitte als JPEG exportieren oder in den Kamera-Einstellungen „Maximale Kompatibilität“ wählen.", 415);
  }
  if (!format) throw new ImageError("Nur JPEG-, PNG-, WebP- und AVIF-Bilder sind erlaubt.", 415);

  let meta;
  try {
    meta = await sharp(buffer, decodeOptions).metadata();
  } catch {
    throw new ImageError("Die Datei konnte nicht als Bild gelesen werden.", 415);
  }
  if (!meta.width || !meta.height) throw new ImageError("Die Datei konnte nicht als Bild gelesen werden.", 415);
  if (meta.width > MAX_EDGE || meta.height > MAX_EDGE) {
    throw new ImageError(`Das Bild ist zu groß (höchstens ${MAX_EDGE} Pixel pro Seite).`, 413);
  }

  const profileName = profileFor(requested, folder);
  const profile = PROFILES[profileName];

  // Normalisiertes Masterbild: gedreht, sRGB, ohne Metadaten, ggf. ohne Rand.
  let base = sharp(buffer, decodeOptions).rotate().toColorspace("srgb");
  const hasAlpha = Boolean(meta.hasAlpha) && profileName === "vehicle";
  if (!hasAlpha) base = base.flatten({ background: "#ffffff" });
  let master = await base.png({ compressionLevel: 6 }).toBuffer({ resolveWithObject: true });
  if (profile.trimTransparent && hasAlpha) {
    try {
      master = await sharp(master.data).trim({ threshold: 10 }).png({ compressionLevel: 6 }).toBuffer({ resolveWithObject: true });
    } catch {
      // Nichts zu beschneiden (z. B. kein transparenter Rand) - so lassen.
    }
  }
  const { width, height } = master.info;

  const key = crypto.randomBytes(12).toString("hex");
  const dir = path.join(UPLOAD_DIR, key);
  fs.mkdirSync(dir, { recursive: true });

  // Nie hochskalieren: Breiten oberhalb des Originals entfallen, die
  // Originalbreite selbst kommt als groesste Stufe dazu.
  const widths = [...new Set([...profile.widths.filter((w) => w < width), Math.min(width, profile.widths.at(-1))])];
  const fallback = hasAlpha ? "png" : "jpeg";
  const variants = [];

  try {
    for (const w of widths) {
      const q = profile.quality(w);
      const resized = sharp(master.data).resize({ width: w, withoutEnlargement: true, kernel: "lanczos3" });
      const outputs = [
        ["avif", resized.clone().avif({ quality: q.avif, effort: 4, chromaSubsampling: "4:2:0" })],
        ["webp", resized.clone().webp({ quality: q.webp, alphaQuality: 95, effort: 5, smartSubsample: true })],
        fallback === "png"
          ? ["png", resized.clone().png({ palette: true, quality: q.png ?? 90, compressionLevel: 9, effort: 8 })]
          : ["jpeg", resized.clone().jpeg({ quality: q.jpeg, mozjpeg: true, chromaSubsampling: "4:2:0" })],
      ];
      for (const [fmt, pipeline] of outputs) {
        const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
        const ext = fmt === "jpeg" ? "jpg" : fmt;
        const file = `${w}.${ext}`;
        fs.writeFileSync(path.join(dir, file), data, { mode: 0o644 });
        variants.push({ format: fmt, width: info.width, height: info.height, bytes: data.length, url: `/uploads/${key}/${file}` });
      }
    }

    // Master ausserhalb des oeffentlichen Ordners, fuer spaetere Neuberechnung.
    await sharp(master.data).webp({ lossless: hasAlpha, quality: 95, effort: 4 }).toFile(path.join(MASTER_DIR, `${key}.webp`));
  } catch (error) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw error;
  }

  const largestFallback = variants.filter((v) => v.format === fallback).at(-1);
  return {
    storageKey: key,
    profile: profileName,
    width,
    height,
    mimeType: fallback === "png" ? "image/png" : "image/jpeg",
    sourceUrl: largestFallback.url,
    variants,
    originalBytes: buffer.length,
  };
};

/** Entfernt alle Dateien eines Mediums (Varianten und Master). */
const removeStored = (storageKey) => {
  if (!/^[a-f0-9]{24}$/.test(String(storageKey || ""))) return;
  fs.rmSync(path.join(UPLOAD_DIR, storageKey), { recursive: true, force: true });
  fs.rmSync(path.join(MASTER_DIR, `${storageKey}.webp`), { force: true });
};

/* ------------------------------------------------------------- Ausgabe */

const MIME = { avif: "image/avif", webp: "image/webp", jpeg: "image/jpeg", png: "image/png" };

/**
 * Bildangaben fuer das Frontend: srcset je Format, damit der Browser
 * Format und Groesse selbst waehlt (AVIF > WebP > JPEG/PNG).
 */
const responsiveImage = (variants, toAbsolute, { alt = "", width, height } = {}) => {
  if (!Array.isArray(variants) || variants.length === 0) return null;
  const byFormat = (fmt) => variants.filter((v) => v.format === fmt).sort((a, b) => a.width - b.width);
  const srcset = (list) => list.map((v) => `${toAbsolute(v.url)} ${v.width}w`).join(", ");
  const fallbackFormat = byFormat("png").length ? "png" : "jpeg";
  const fallback = byFormat(fallbackFormat);
  if (fallback.length === 0) return null;
  return {
    src: toAbsolute(fallback.at(-1).url),
    srcset: srcset(fallback),
    alt,
    width: width ?? fallback.at(-1).width,
    height: height ?? fallback.at(-1).height,
    sources: ["avif", "webp"]
      .filter((fmt) => byFormat(fmt).length)
      .map((fmt) => ({ type: MIME[fmt], srcset: srcset(byFormat(fmt)) })),
  };
};

/** Variante, deren Breite am naechsten an `target` liegt (fuer Einzel-URLs). */
const closestVariant = (variants, target, format) => {
  const list = (variants || []).filter((v) => !format || v.format === format);
  if (list.length === 0) return null;
  return list.reduce((best, v) => (Math.abs(v.width - target) < Math.abs(best.width - target) ? v : best));
};

module.exports = {
  MAX_BYTES,
  PROFILES,
  ImageError,
  detectFormat,
  processUpload,
  removeStored,
  responsiveImage,
  closestVariant,
  profileFor,
};
