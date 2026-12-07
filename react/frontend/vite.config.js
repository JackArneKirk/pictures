import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src')
        }
    },
    server: {
        proxy: {
            "/api/auth": {
                target: "http://localhost:8081",
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/api\/auth/, ""),
                secure: false},
            "/api/collection": {
                target: "http://localhost:8080",
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/api\/collection/, "/collection"),
                secure: false},
            "/api/photo": {
                target: "http://localhost:8080",
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/api\/photo/, ""),
                secure: false},
            "/user": {
                target: "http://localhost:8080",
                changeOrigin: true,
                rewrite: (path) => path,
                secure: false}
        }
    }
});