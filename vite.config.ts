import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {publicPreviewRouting} from './scripts/preview-routing.mjs';
export default defineConfig({
  plugins:[react(),publicPreviewRouting()],
  server:{port:5173},
  build:{manifest:true},
});
