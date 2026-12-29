import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the React dev server forwards /api calls to the Python API.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": "http://127.0.0.1:5000" } },
});
