import { defineConfig } from "vite";
export default defineConfig({
  envDir: false,
  build: {
    outDir: "dist31",
    assetsInlineLimit: 0,
    rollupOptions: {
      onwarn(warn, log) {
        if (
          warn.code === "MODULE_LEVEL_DIRECTIVE" &&
          warn.message.includes("use client")
        )
          return;
        log(warn);
      },
    },
  },
});
