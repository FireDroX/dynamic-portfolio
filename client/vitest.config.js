import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react({ compiler: true })],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{js,jsx}"],
    pool: "threads",
  },
});
