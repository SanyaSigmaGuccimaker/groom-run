import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

function serveWasmRaw(baseDir) {
  return (req, res, next) => {
    const url = (req.url || '').split('?')[0];
    if (!url.startsWith('/wasm/')) return next();
    const file = path.join(rootDir, baseDir, url);
    if (!file.startsWith(path.join(rootDir, baseDir))) return next();
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
    res.setHeader('Content-Type', file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
    fs.createReadStream(file).pipe(res);
  };
}

export default defineConfig({
  plugins: [
    {
      name: 'serve-wasm-raw',
      configureServer(server) {
        server.middlewares.use(serveWasmRaw('public'));
      },
      configurePreviewServer(server) {
        server.middlewares.use(serveWasmRaw('dist'));
      },
    },
  ],
  server: {
    host: true,
    allowedHosts: true,
  },
  preview: {
    host: true,
    allowedHosts: true,
  },
});
