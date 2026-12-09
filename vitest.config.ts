import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";
export default defineWorkersConfig({
  test: {
    poolOptions: {
      workers: {
        wrangler: { configPath: "./wrangler.jsonc" },
        singleWorker: true,
        isolatedStorage: false,
        miniflare: { compatibilityDate: "2025-09-06" },
      },
    },
  },
});
