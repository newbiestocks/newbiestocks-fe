// Proxy lokal menjaga URL API tetap satu origin saat pengembangan.
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({ plugins: [vue(), tailwindcss()], server: { proxy: { '/api': { target: 'http://127.0.0.1:8000', ws: true } } } })
