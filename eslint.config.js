import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', 'coverage/', '.local/', '_template-materia/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    // I motori restano puri: nessuna dipendenza dalla UI né dal DOM.
    files: ['src/engine/**/*.ts', 'src/generators/**/*.ts', 'src/figures/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['preact', 'preact/*', '**/ui/**', '**/storage/**'] },
      ],
    },
  },
  prettier,
);
