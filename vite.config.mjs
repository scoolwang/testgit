import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  // 使用相对路径，保证 Electron 通过 file:// 加载打包产物时资源路径正确
  base: './',
  server: {
    port: 5733,
    strictPort: true,
  },
})
