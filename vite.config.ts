import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  server: {
    port: 3000,
    host: true,
    // The site is reverse-proxied behind <label>.<PUBLIC_SITE_DOMAIN>; the proxy
    // masks the Host to localhost:3000, but accept any host so a dev server never
    // rejects a proxied request with "Blocked request".
    allowedHosts: true,
  },
  // Safety net: polyfill Node.js globals for any server-only code that leaks
  // into the client bundle (e.g. Buffer via bcryptjs). The primary fix is
  // dynamic imports in server functions — this catches any remaining leaks.
  define: {
    global: "globalThis",
    "process.env": "{}",
  },
  resolve: {
    alias: {
      // Use the browser-compatible 'buffer' npm package as a polyfill
      buffer: "buffer/",
    },
  },
  optimizeDeps: {
    esbuild: {
      define: { global: "globalThis" },
    },
  },
  plugins: [
    tailwindcss(),
    tsConfigPaths({
      projects: ["./tsconfig.json"],
    }),
    tanstackStart(),
    viteReact(),
  ],
});
