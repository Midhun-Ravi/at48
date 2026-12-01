import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Injects preload hints for the latin and latin-ext (Rupee U+20B9) Inter Variable WOFF2 subsets in production builds. */
function interFontPreload(): Plugin {
  return {
    name: 'at48-inter-font-preload',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(_html, ctx) {
      if (!ctx.bundle) return [];
      const fontFiles = Object.keys(ctx.bundle).filter(
        file =>
          /^assets\/inter-latin(?:-ext)?-wght-normal.*\.woff2$/.test(file)
      );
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
