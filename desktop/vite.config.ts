import {defineConfig, type Plugin} from 'vite';
import react from '@vitejs/plugin-react';

// The security policy in index.html applies to the built app. The dev server needs inline scripts, so drop it there.
const devWithoutCsp: Plugin = {
  name: 'dev-without-csp',
  transformIndexHtml: {order: 'post', handler: (html, ctx) => (ctx.server ? html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '') : html)},
};

export default defineConfig({
  base: './', plugins: [react(), devWithoutCsp], build: {outDir: 'dist', emptyOutDir: true}, server: {port: 5173, strictPort: true},
});
