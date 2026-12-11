import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_BASE lets you host under a sub-path, e.g. GitHub Pages project sites:
//   VITE_BASE=/marketpilot/ npm run build
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
});
