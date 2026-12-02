import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Injects preload hints for the latin and U+20B9 Rupee Inter Variable WOFF2 subsets in production builds. */
function interFontPreload(): Plugin {
  return {
    name: 'at48-inter-font-preload',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(_html, ctx) {
      const bundleKeys = ctx.bundle ? Object.keys(ctx.bundle) : [];
      const latinFonts = bundleKeys.filter(
        file => /^assets\/inter-latin-wght-normal.*\.woff2$/.test(file)
      );
      if (latinFonts.length === 0) {
        throw new Error('interFontPreload: expected an Inter latin wght-normal .woff2 asset in the build bundle, found none.');
      }
      const rupeeFonts = bundleKeys.filter(
        file => /^assets\/inter-rupee-wght-normal.*\.woff2$/.test(file)
      );
      if (rupeeFonts.length === 0) {
        throw new Error('interFontPreload: expected an Inter Rupee (U+20B9) wght-normal .woff2 asset in the build bundle, found none.');
      }
      return [...latinFonts, ...rupeeFonts].map(href => ({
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
    assetsInlineLimit: filePath => (filePath.endsWith('.woff2') ? false : undefined),
  },
  test: { environment: 'node', include: ['src/tests/**/*.test.ts'] },
});
