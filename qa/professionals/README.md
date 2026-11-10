# Synthetic professional-profile visual QA

These fixtures are clearly marked as demonstration data. They are never imported
by the production entry point, authentication flow or database migration.
The preview uses the real profile presentation and directory screen, with a
same-origin synthetic HTTP server rather than production data.

From the app repository (do not export concurrently with another build):

```sh
EXPO_PUBLIC_API_BASE_URL=https://visual-fixture.invalid node qa/professionals/export-preview.mjs
node qa/professionals/serve.mjs
```

The server binds `0.0.0.0:8080`. Query parameters: `role=doctor|pharmacist`,
`theme=light|dark`, `view=directory`, and directory `state=empty|error`.
The team-consultation demo action is intentionally non-transactional; actual
navigation/contract behavior is covered separately by app tests.

Run the browser checks with Playwright/Chromium installed in the environment:

```sh
node qa/professionals/check-preview.mjs
```

For isolated tooling without changing app dependencies:

```sh
npm install --prefix .arena/visual-tools --no-audit --no-fund playwright
.arena/visual-tools/node_modules/.bin/playwright install chromium
PLAYWRIGHT_MODULE="$PWD/.arena/visual-tools/node_modules/playwright/index.mjs" \
  node qa/professionals/check-preview.mjs
```

Optional `QA_URL` and `ARTIFACT_DIR` override the driver URL and artifact folder.
The defaults are the local QA server and `.arena/professionals-qa`.

Twenty checks: both roles, light/dark themes and widths 320/390/840/1440;
correct selected-profile navigation for both roles; empty/error directory states.
Checks assert image loading, no root horizontal overflow or uncaught page error,
no pharmacist-team CTA on a doctor profile, and no fake list rows on failed/empty
responses. At 390 px, both the top and lower sections are captured.
Screenshots are visual evidence, not proof of a production deployment or a native
Android/iOS release. Reproduce business/security tests with the backend's
separate PostgreSQL harness.
