import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// One address, one port: every request that starts with /api goes on to your API server.
export default defineConfig({
  plugins: [react()],
  publicDir: "../theme",
  server: {
    port: 5173,
    strictPort: true,
    fs: { allow: [".."] },
    proxy: { "/api": "http://127.0.0.1:3001" },
  },
});
