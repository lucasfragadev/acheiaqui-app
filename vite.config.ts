/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: "index.html",
        navigateFallbackDenylist: [/^\/cv5ia9kr3f2klzdpyaofv0jajkdad3\.html$/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/.*/i,
            handler: "NetworkOnly",
          },
        ],
      },
      includeAssets: [
        "logos/favicon.ico",
        "logos/apple-touch-icon.png",
        "robots.txt",
        "sitemap.xml",
        "google7d23af2ca00e00d5.html",
        "cv5ia9kr3f2klzdpyaofv0jajkdad3.html",
      ],
      manifest: {
        id: "/",
        start_url: "/",
        scope: "/",
        name: "AcheiAqui",
        short_name: "AcheiAqui",
        description:
          "Encontre comércios, serviços e negócios locais perto de você.",
        lang: "pt-BR",
        theme_color: "#161849",
        background_color: "#161849",
        display: "standalone",
        orientation: "portrait",
        icons: [
          {
            src: "/logos/web-app-manifest-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/logos/web-app-manifest-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/logos/web-app-manifest-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "maskable",
          },
          {
            src: "/logos/web-app-manifest-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
  test: {
    include: ["src/**/*.test.ts"],
  },
  optimizeDeps: {
    exclude: ["lucide-react"],
  },
  server: {
    port: 5173,
    host: true,
    allowedHosts: ["acheiaqui.app.br"],
    hmr: {
      overlay: false,
    },
  },
  preview: {
    allowedHosts: ["acheiaqui.app.br"],
  },
  build: {
    sourcemap: false,
    minify: "terser",
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react-dom")) return "react-dom";
          if (id.includes("node_modules/react-router")) return "react-router";
          if (id.includes("node_modules/react")) return "react";
          if (id.includes("node_modules/@tanstack")) return "react-query";
          if (id.includes("node_modules/@supabase/auth-js")) {
            return "supabase-auth";
          }
          if (id.includes("node_modules/@supabase/postgrest-js")) {
            return "supabase-postgrest";
          }
          if (id.includes("node_modules/@supabase/realtime-js")) {
            return "supabase-realtime";
          }
          if (id.includes("node_modules/@supabase/storage-js")) {
            return "supabase-storage";
          }
          if (id.includes("node_modules/@supabase/functions-js")) {
            return "supabase-functions";
          }
          if (id.includes("node_modules/@supabase/supabase-js")) {
            return "supabase-client";
          }
        },
      },
    },
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
    },
  },
});
