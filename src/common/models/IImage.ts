/** Eine Quelle in einem bestimmten Format, z. B. AVIF oder WebP. */
export interface IImageSource {
    /** MIME-Typ, z. B. "image/avif". */
    type: string;
    /** srcset mit Breitenangaben, z. B. "a-480.avif 480w, a-960.avif 960w". */
    srcSet: string;
}

/**
 * Bild in mehreren Größen und Formaten.
 *
 * Das Backend erzeugt beim Upload Varianten (siehe server/src/images.js).
 * Ältere oder verlinkte Bilder haben nur `src` - dann wird genau diese
 * Datei verwendet.
 */
export interface IResponsiveImage {
    /** Rückfallebene für Browser ohne <picture>, meist JPEG. */
    src: string;
    alt: string;
    width?: number;
    height?: number;
    /** Moderne Formate in Reihenfolge der Bevorzugung (AVIF vor WebP). */
    sources?: IImageSource[];
    /** srcset der Rückfallebene (JPEG/PNG) in mehreren Breiten. */
    srcSet?: string;
    caption?: string;
}
