import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pwaServiceWorkerPlugin } from './pwa-sw-plugin.mjs';

describe('pwaServiceWorkerPlugin', () => {
  it('genera sw.js deterministico con precache, esclusione .map e SKIP_WAITING', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mz-pwa-test-'));
    try {
      const outDir = join(dir, 'dist');
      mkdirSync(join(outDir, 'assets'), { recursive: true });
      writeFileSync(join(outDir, 'index.html'), '<html></html>');
      writeFileSync(join(outDir, 'manifest.webmanifest'), '{}');
      writeFileSync(join(outDir, 'assets', 'app.js'), 'console.log(1);');
      writeFileSync(join(outDir, 'assets', 'app.js.map'), '{}');

      const plugin = pwaServiceWorkerPlugin();
      plugin.configResolved({
        root: dir,
        base: '/Architettura_Allenamento_M-Z/',
        build: { outDir: 'dist' },
      });
      plugin.closeBundle();

      const sw = readFileSync(join(outDir, 'sw.js'), 'utf8');
      expect(sw).toContain('const BASE = "/Architettura_Allenamento_M-Z/";');
      expect(sw).toContain('/Architettura_Allenamento_M-Z/assets/app.js');
      expect(sw).not.toContain('app.js.map');
      expect(sw).toContain('SKIP_WAITING');
      expect(sw).toContain("startsWith('mz-arch-')");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
