import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // The API only trusts this origin (backend CLIENT_URL), so fail instead of
  // silently moving to another port when 5175 is busy.
  server: { port: 5175, strictPort: true },
});
