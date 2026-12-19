import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Local development only: with API_PROXY_TARGET in .env.local, /aws-api is passed on to the real API.
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, ".", "").API_PROXY_TARGET;
  return {
    plugins: [react(), tailwindcss()],
    server: target
      ? { proxy: { "/aws-api": { target, changeOrigin: true, rewrite: (path) => path.replace(/^\/aws-api/, "") } } }
      : undefined,
  };
});
