/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_API_DOCS_URL: string;
  readonly VITE_BASE_URL: string;
  readonly VITE_R2_IMAGE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}