import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

/**
 * After `vite build`, bundles dist/index.html + its generated CSS/JS assets into
 * a single self-contained file at dist/local-editor.html so users can export
 * their project as one portable HTML file and host/open it locally.
 */
function standaloneHtmlPlugin(): Plugin {
  const outName = 'local-editor.html';

  return {
    name: 'standalone-local-html',
    closeBundle(error?: Error): void {
      if (error) return;
      const distDir = path.resolve(__dirname, 'dist');
      const indexPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexPath)) return;

      let html = fs.readFileSync(indexPath, 'utf-8');

      // Remove modulepreload hints (everything will be inlined)
      html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, '');

      // Inline local stylesheets
      html = html.replace(
        /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["'](\/[^"']+\.css)["'][^>]*>/gi,
        (fullMatch, href: string) => {
          const cssFile = path.join(distDir, href.replace(/^\//, ''));
          if (!fs.existsSync(cssFile)) return fullMatch;
          const css = fs.readFileSync(cssFile, 'utf-8').replace(/<\/style/gi, '<\\/style');
          return `<style data-inlined="${href}">${css}</style>`;
        },
      );

      // Inline local module scripts
      html = html.replace(
        /<script\b[^>]*type=["']module["'][^>]*src=["'](\/[^"']+\.js)["'][^>]*><\/script>/gi,
        (fullMatch, src: string) => {
          const jsFile = path.join(distDir, src.replace(/^\//, ''));
          if (!fs.existsSync(jsFile)) return fullMatch;
          const js = fs
            .readFileSync(jsFile, 'utf-8')
            .replace(/<\/script/gi, '<\\/script')
            .replace(/<!--/g, '<\\!--');
          return `<script type="module" data-inlined="${src}">${js}</script>`;
        },
      );

      // Mark HTML as standalone bundle so the exporter can verify it
      html = html.replace(
        '<head>',
        '<head>\n    <meta name="scpsl-standalone" content="true" />',
      );

      fs.writeFileSync(path.join(distDir, outName), html, 'utf-8');
    },
    configureServer(server): void {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.split('?')[0] === `/${outName}`) {
          const filePath = path.resolve(__dirname, 'dist', outName);
          if (fs.existsSync(filePath)) {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(fs.readFileSync(filePath, 'utf-8'));
            return;
          }
        }
        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      standaloneHtmlPlugin(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
