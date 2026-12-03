import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { claudeBridge } from './server/claudeCode';
import { campaignSaves } from './server/saves';

export default defineConfig({
  // Relative paths, so the same build works at the root (the app on this computer) and in a
  // subfolder (the copy on GitHub Pages, at /augury/).
  base: './',
  // claudeBridge lets the story partner use the Claude login on this computer (see server/claudeCode.ts).
  // campaignSaves writes campaigns to files, as the desktop app does, but into saves-dev/ so test
  // campaigns never land on top of real ones.
  plugins: [react(), claudeBridge(), campaignSaves({ dir: fileURLToPath(new URL('./saves-dev', import.meta.url)) })],
  server: { port: 5820, strictPort: true, watch: { ignored: ['**/saves-dev/**'] } },
  test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts'] },
});
