// Proxy lokal menjaga URL API tetap satu origin saat pengembangan.
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({ plugins: [vue()], server: { proxy: { '/api': { target: 'http://127.0.0.1:8000', ws: true } } } })
