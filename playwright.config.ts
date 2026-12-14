import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  timeout: 45000,
  workers: 2,
  reporter: "line",
  use: { baseURL: "http://127.0.0.1:4183", reducedMotion: "reduce" },
  webServer: {
    command:
      "node scripts/test-site.mjs && node node_modules/vite/bin/vite.js preview --outDir .tools/browser-tests --host 127.0.0.1 --port 4183 --strictPort",
    url: "http://127.0.0.1:4183",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "desktop",
      use: {
        browserName: "chromium",
        channel: "chromium",
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "phone",
      use: {
        browserName: "chromium",
        channel: "chromium",
        isMobile: true,
        hasTouch: true,
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: "firefox",
      use: { browserName: "firefox", viewport: { width: 768, height: 1024 } },
    },
    {
      name: "webkit",
      use: {
        browserName: "webkit",
        hasTouch: true,
        viewport: { width: 320, height: 640 },
      },
    },
  ],
});


