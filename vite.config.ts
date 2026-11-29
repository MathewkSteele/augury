import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { claudeBridge } from './server/claudeCode';

export default defineConfig({
  // claudeBridge lets the story partner use the Claude login on this computer (see server/claudeCode.ts).
  plugins: [react(), claudeBridge()],
  server: { port: 5820, strictPort: true },
  test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts'] },
});
