// Only preview deployments include the sample workspace. The main app never imports this entry.
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
if (
  process.env.VERCEL_ENV !== 'preview' &&
  !(process.env.ATS_PREVIEW === '1' && !process.env.VERCEL_ENV)
)
  process.exit(0);
const mock = resolve('scripts/partner-preview/sample.ts');
await build({
  configFile: false,
  publicDir: false,
  envFile: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'sample-data-only',
      enforce: 'pre',
      resolveId(id, importer) {
        if (
          importer?.includes('/src/') &&
          /(?:^|\/)(?:supabase|pushNotifications|lib\/api)(?:\.ts)?$/.test(id)
        )
          return mock;
        if (id.startsWith('@supabase/'))
          throw Error('Live client import blocked in the sample workspace');
      },
      transform(code, id) {
        if (
          id.includes('/src/') &&
          id.endsWith('.tsx') &&
          code.includes('window.location.assign(')
        )
          return code.replaceAll(
            'window.location.assign(',
            'window.previewNavigate(',
          );
      },
    },
    react(),
  ],
  build: {
    outDir: 'dist/partner-demo',
    emptyOutDir: true,
    lib: {
      entry: resolve('scripts/partner-preview/entry.tsx'),
      name: 'PartnerPreview',
      formats: ['iife'],
      fileName: () => 'partner.js',
      cssFileName: 'partner',
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const js = await readFile('dist/partner-demo/partner.js', 'utf8');
if (/supabase\.co|supabase-js|sb_publishable_|eyJhbGciOi/.test(js))
  throw Error('Unexpected live configuration in preview');
await writeFile(
  'dist/partner-preview.html',
  `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; img-src data:; font-src 'self' data:; form-action 'none'; base-uri 'none'">
<title>Vorlen | Partner preview</title>
<link rel="stylesheet" href="./partner-demo/partner.css">
<script defer src="./partner-demo/partner.js"></script>
</head>
<body><div id="root"></div></body></html>`,
);
