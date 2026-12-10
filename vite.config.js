import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// 源码在 web/，构建产物直接写进 public/，
// 这样 server.mjs 不用改，仍然托管 public/ 目录。
export default defineConfig({
  root: 'web',
  plugins: [vue()],
  build: {
    outDir: '../public',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      // 开发时把 /api 转发给本地 Node 服务（另开一个终端跑 npm start）
      '/api': 'http://127.0.0.1:3210',
    },
  },
});
