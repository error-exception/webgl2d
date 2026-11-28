import { defineConfig } from "vite"
import { fileURLToPath, URL } from "node:url"


export default defineConfig({
    build: {

        target: "es2022",          // WebGL2 本来就是现代浏览器
        sourcemap: true,
        minify: false,
        copyPublicDir: false,      // 库不需要 public
        emptyOutDir: true,         // 注意执行顺序：vite build 先跑，tsc 后跑
        lib: {
            entry: fileURLToPath(new URL("./lib/index.ts", import.meta.url)),
            formats: ["es"],       // 只出 ESM
            fileName: () => "webgl2d.js",
        },
        rolldownOptions: {
            external: [],          // 零依赖：全部打进来
        },
    },
    server: {
        hmr: false,
        proxy: {
            '/api': {
            target: 'http://localhost:8080',
            changeOrigin: true
        },
        "/fonts": {
            target: 'http://localhost:8080',
            changeOrigin: true
        },
        "/ws": {
            target: 'ws://localhost:8080',
            ws: true,
            changeOrigin: true
        }
    }
  }
})
