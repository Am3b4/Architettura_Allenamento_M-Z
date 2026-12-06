import { describe, expect, it } from 'vitest';
import { findViolations, missingIgnores } from './copyright-rules.mjs';

describe('findViolations', () => {
  it('accetta i file del progetto', () => {
    expect(
      findViolations([
        'index.html',
        'src/main.tsx',
        'docs/PRD.md',
        'content/bank/.gitkeep',
        'public/icon-192.png',
        'public/icon-512.png',
        'public/apple-touch-icon.png',
      ]),
    ).toEqual([]);
  });

  it('rifiuta cartelle del corso (anche annidate), PDF, immagini raster e pagine salvate', () => {
    const v = findViolations([
      'Esami/2026-02-04.pdf',
      'docs/Esami/appunti.txt',
      'esercizi/foglio1.txt',
      '.local/testi/lez11.txt',
      'public/slide.PDF',
      'tmp/page1.png',
      'docs/TWiki.html',
      'docs/TWiki_files/style.css',
    ]);
    expect(v).toHaveLength(8);
  });
});

describe('missingIgnores', () => {
  it('rileva voci mancanti in .gitignore', () => {
    expect(
      missingIgnores('/Lezioni/\n/Libro/\n/Pagine/\n/Esami/\n/Esercizi/\n/.local/\n*.pdf\n'),
    ).toEqual([]);
    expect(missingIgnores('/Lezioni/\n')).toContain('*.pdf');
  });
});
