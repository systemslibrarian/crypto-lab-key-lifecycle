import { defineConfig } from 'vitest/config';
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide';
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit';

export default defineConfig({
  base: '/crypto-lab-key-lifecycle/',
  worker: { format: 'es' as const },
  plugins: [
    pyodideAssets(),
    pythonKit({ directory: 'python', fileName: 'key-lifecycle-python-kit.zip', prefix: 'key-lifecycle-python-kit' }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});
