// Regole di copyright (UAC-PLT-2): il materiale del corso non deve mai essere tracciato da git.

/** Cartelle del materiale del corso, mai ammesse nel repository. */
export const FORBIDDEN_DIRS = ['Lezioni', 'Libro', 'Pagine', 'Esami', 'Esercizi', '.local'];

/** Estensioni raster/documenti non ammesse (es. render di PDF o dispense). */
export const FORBIDDEN_EXTS = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.bmp',
  '.pptx',
  '.docx',
  '.odt',
  '.djvu',
  '.epub',
];

/** Asset esplicitamente ammessi (icone PWA). */
export const ALLOWED_ASSETS = [
  'public/icon-192.png',
  'public/icon-512.png',
  'public/apple-touch-icon.png',
];

/** File HTML ammessi: solo l'entry point di Vite (niente pagine TWiki salvate). */
export const ALLOWED_HTML = ['index.html'];

/**
 * Restituisce le violazioni per un elenco di percorsi tracciati (output di `git ls-files`).
 * @param {string[]} files
 * @returns {string[]}
 */
export function findViolations(files) {
  const out = [];
  for (const raw of files) {
    const f = raw.replaceAll('\\', '/');
    const lower = f.toLowerCase();
    const segments = f.split('/');
    if (segments.some((s) => FORBIDDEN_DIRS.some((d) => d.toLowerCase() === s.toLowerCase()))) {
      out.push(`${f}: cartella del materiale del corso`);
    } else if (lower.endsWith('.pdf')) {
      out.push(`${f}: file PDF`);
    } else if (/\.html?$/.test(lower) && !ALLOWED_HTML.includes(f)) {
      out.push(`${f}: file HTML non ammesso (possibile pagina salvata)`);
    } else if (/(^|\/)[^/]*_files\//.test(f)) {
      out.push(`${f}: risorse di una pagina web salvata`);
    } else if (FORBIDDEN_EXTS.some((ext) => lower.endsWith(ext)) && !ALLOWED_ASSETS.includes(f)) {
      out.push(`${f}: immagine raster o documento non ammesso`);
    }
  }
  return out;
}

/**
 * Controlla che `.gitignore` escluda tutte le cartelle vietate e i PDF.
 * @param {string} gitignore
 * @returns {string[]}
 */
export function missingIgnores(gitignore) {
  const lines = new Set(gitignore.split(/\r?\n/).map((l) => l.trim()));
  const required = [...FORBIDDEN_DIRS.map((d) => `/${d}/`), '*.pdf'];
  return required.filter((r) => !lines.has(r) && !lines.has(r.replace(/^\//, '')));
}
