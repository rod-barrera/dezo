import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ command, isPreview }) => {
  const projectPath = (process.env.VITE_BASE_PATH ?? "/dezo/").replace(/^\/+|\/+$/g, "");
  const base = (command === "build" || isPreview) && projectPath ? "/" + projectPath + "/" : "/";

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        injectRegister: false,
        scope: base,
        manifest: {
          id: base,
          scope: base,
          start_url: base,
          name: "Dezo",
          short_name: "Dezo",
          description: "Tu diario de alimentación",
          lang: "es-CL",
          display: "standalone",
          theme_color: "#161616",
          background_color: "#161616",
          icons: [
            { src: "icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
          ],
        },
        includeAssets: ["apple-touch-icon.png"],
        workbox: {
          clientsClaim: true,
          globPatterns: ["**/*.{html,js,css,png,woff2,webmanifest}"],
          navigateFallback: "index.html",
        },
      }),
    ],
  };
});
