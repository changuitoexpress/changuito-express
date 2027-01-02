import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
const minima = { name: "app-minima", enforce: "pre" as const, resolveId: function (s: string) { return /(^|\/)App$/.test(s) ? process.cwd() + "/src/demo/appMinima.tsx" : null; } };
export default defineConfig({ plugins: [minima, react()], base: "./", build: { outDir: "/home/user/comision-demo", emptyOutDir: true, copyPublicDir: false, modulePreload: false, rollupOptions: { input: "comision-demo.html", output: { inlineDynamicImports: true, entryFileNames: "app.js", assetFileNames: "app[extname]" } } } });
