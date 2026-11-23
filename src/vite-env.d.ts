/// <reference types="vite/client" />

interface ImportMetaEnv {
    /** Basis-URL der API, z. B. https://api.example.at/wp-json/wp/v2 */
    readonly REACT_APP_API_BASE?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
