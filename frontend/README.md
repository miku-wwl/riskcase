# RiskCase web console

Use Node.js 22.13+ or 24+ and pnpm 12.23.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm lint
pnpm format:check
pnpm exec playwright install chromium
pnpm test
pnpm build
```

The repository README describes the local API and disposable PostgreSQL setup.
The development server proxies the API to `http://localhost:5250`. Set
`RISKCASE_API_URL` to use a local API on a different port.

Build the .NET API before running `pnpm generate-api`. This regenerates
`src/generated/riskcase-api.ts` using NSwag against the API's OpenAPI output.
The full browser regression lives in `test/e2e` at the repository root.

The dashboard counts cases through the server-side queue API. Queue search,
filters and pagination use that API. Column sorting applies to the current
page. Recent activity includes the source and alert reference when visible
rows share a customer name.

Publish from the repository root with `dotnet publish
backend/RiskCase.Api/RiskCase.Api.csproj -c Release`. The target installs frozen
pnpm dependencies, regenerates the API client and includes the built console in
`wwwroot`. The published ASP.NET app serves the SPA and API on the same origin.
See the root README for database configuration, identity provisioning and TLS.

This application was bootstrapped from [shadcn-admin at 0b401ca](https://github.com/satnaing/shadcn-admin/tree/0b401cae16ef309cf79a1fe1638f46c4778f06fa).
See [LICENSE](LICENSE) for the upstream MIT terms and copyright.
