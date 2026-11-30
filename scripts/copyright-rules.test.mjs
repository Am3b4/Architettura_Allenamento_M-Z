import { describe, expect, it } from 'vitest';
import { findViolations, missingIgnores } from './copyright-rules.mjs';

describe('findViolations', () => {
  it('accetta i file del progetto', () => {
    expect(
      findViolations(['index.html', 'src/main.tsx', 'docs/PRD.md', 'content/bank/.gitkeep']),
    ).toEqual([]);
  });

  it('rifiuta cartelle del corso, PDF e pagine salvate', () => {
    const v = findViolations([
      'Esami/2026-02-04.pdf',
      'esercizi/foglio1.txt',
      '.local/testi/lez11.txt',
      'public/slide.PDF',
      'docs/TWiki.html',
      'docs/TWiki_files/style.css',
    ]);
    expect(v).toHaveLength(6);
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
