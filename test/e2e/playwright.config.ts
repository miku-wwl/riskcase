import { defineConfig, devices } from "@playwright/test";

const apiUrl = process.env.RISKCASE_API_URL ?? "http://127.0.0.1:5250";
const frontendUrl = process.env.RISKCASE_WEB_URL ?? "http://127.0.0.1:5173";
const connectionString = process.env["ConnectionStrings__RiskCaseDb"] ?? "Host=localhost;Port=5432;Database=riskcase_e2e;Username=postgres;Password=postgres";

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "list" : "html",
  use: {
    baseURL: frontendUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: process.env.RISKCASE_EXTERNAL_E2E === "1" ? undefined : [
    {
      command: `dotnet run --configuration Release --no-build --no-launch-profile --project backend/RiskCase.Api/RiskCase.Api.csproj --urls ${apiUrl}`,
      cwd: "../..",
      url: `${apiUrl}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ASPNETCORE_ENVIRONMENT: "Testing",
        RiskCase__IngestionApiKey: "e2e-test-key",
        ConnectionStrings__RiskCaseDb: connectionString,
      },
    },
    {
      command: `pnpm --dir frontend dev --host 127.0.0.1 --port ${new URL(frontendUrl).port}`,
      cwd: "../..",
      url: frontendUrl,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { RISKCASE_API_URL: apiUrl },
    },
  ],
  outputDir: "test-results",
});
