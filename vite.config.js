var _a, _b, _c, _d, _e, _f, _g;
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';
// Default dev server: HTTPS on port 4175 (your reserved ngrok domain forwards here).
// No env vars or flags needed — just run `npm run dev`.
var serverConfig = {
    port: 4175,
    host: true,
    allowedHosts: true,
    https: {
        key: fs.readFileSync(path.join(process.cwd(), 'key.pem')),
        cert: fs.readFileSync(path.join(process.cwd(), 'cert.pem')),
    },
};
export default defineConfig({
    plugins: [
        react(),
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['favicon.ico', 'apple-touch-icon.png'],
            manifest: {
                name: 'Clipboard Manager',
                short_name: 'ClipManager',
                description: 'Local-first clipboard history with optional Google cloud sync',
                theme_color: '#0f172a',
                background_color: '#ffffff',
                display: 'standalone',
                orientation: 'portrait-primary',
                scope: '/',
                start_url: '/',
                icons: [
                    {
                        src: 'pwa-192x192.png',
                        sizes: '192x192',
                        type: 'image/png',
                        purpose: 'any maskable'
                    },
                    {
                        src: 'pwa-512x512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'any maskable'
                    }
                ]
            }
        })
    ],
    server: serverConfig,
    preview: {
        allowedHosts: true,
    },
});
// Expose Firebase config for the browser, with environment variable fallback
(_a = process.env).VITE_FIREBASE_API_KEY || (_a.VITE_FIREBASE_API_KEY = 'AIzaSyAPYElqVQsJBWpsRUt84XZIpAV0LMbqp4U');
(_b = process.env).VITE_FIREBASE_AUTH_DOMAIN || (_b.VITE_FIREBASE_AUTH_DOMAIN = 'clipboard-manager-37af0.firebaseapp.com');
(_c = process.env).VITE_FIREBASE_PROJECT_ID || (_c.VITE_FIREBASE_PROJECT_ID = 'clipboard-manager-37af0');
(_d = process.env).VITE_FIREBASE_STORAGE_BUCKET || (_d.VITE_FIREBASE_STORAGE_BUCKET = 'clipboard-manager-37af0.firebasestorage.app');
(_e = process.env).VITE_FIREBASE_MESSAGING_SENDER_ID || (_e.VITE_FIREBASE_MESSAGING_SENDER_ID = '752115512771');
(_f = process.env).VITE_FIREBASE_APP_ID || (_f.VITE_FIREBASE_APP_ID = '1:752115512771:web:14ea07082c963163247976');
(_g = process.env).VITE_FIREBASE_MEASUREMENT_ID || (_g.VITE_FIREBASE_MEASUREMENT_ID = "G-9092Y3QJ93");
