import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Injects a preload hint for the primary latin Inter Variable WOFF2 subset in production builds (latin-ext loads via unicode-range). */
function interFontPreload(): Plugin {
  return {
    name: 'at48-inter-font-preload',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(_html, ctx) {
      const bundleKeys = ctx.bundle ? Object.keys(ctx.bundle) : [];
      const fontFiles = bundleKeys.filter(
        file => /^assets\/inter-latin-wght-normal.*\.woff2$/.test(file)
      );
      if (fontFiles.length === 0) {
        throw new Error('interFontPreload: expected an Inter latin wght-normal .woff2 asset in the build bundle, found none.');
      }
      return fontFiles.map(href => ({
        tag: 'link',
        attrs: {
          rel: 'preload',
          as: 'font',
          type: 'font/woff2',
          href: `/${href}`,
          crossorigin: '',
        },
        injectTo: 'head' as const,
      }));
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), interFontPreload()],
  build: {
    chunkSizeWarningLimit: 800,
  },
  test: { environment: 'node', include: ['src/tests/**/*.test.ts'] },
});
