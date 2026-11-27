/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Встроенный ключ RAWG, задаётся при сборке (секрет GitHub RAWG_API_KEY) */
  readonly VITE_RAWG_KEY?: string;
}
