/// <reference types="vite/client" />

interface ImportMetaEnv {
    /** Basis-URL der API, z. B. https://api.example.at/wp-json/wp/v2 */
    readonly REACT_APP_API_BASE?: string;
    /** Bevorzugte Domain für Canonical, Sitemap und Open Graph, z. B. https://ff-hausmannstaetten.at */
    readonly VITE_SITE_URL?: string;
    /** Adresse der Planspiel-Plattform, z. B. https://planspiel.ff-hausmannstaetten.at */
    readonly VITE_PLANSPIEL_URL?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
