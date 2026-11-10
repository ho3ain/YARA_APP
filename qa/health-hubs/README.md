# Health Hubs — isolated QA

This entry mounts the actual Doctor/Pharmacy/Store/reference/pharmacy-directory screens and the actual Professionals navigator. It is **not** the production entry, login flow, or a production authentication bypass.

Every page displays a Persian QA banner. The user, professional profiles, medication and pharmacy records are synthetic. GET-only fixture responses are served on the same origin. Writes return 405. Clinical/treatment destinations in this isolated navigator show an explicitly labelled navigation-contract notice; they do **not** simulate a successful consultation or treatment workflow.

## Export and serve

From the APP root:

```sh
NODE_OPTIONS=--max-old-space-size=1024 EXPO_PUBLIC_API_BASE_URL=https://qa.invalid node qa/health-hubs/export-preview.mjs
node qa/health-hubs/serve.mjs
```

The exporter temporarily selects `qa/health-hubs/preview.tsx` and restores the original `package.json` in `finally`. Output is generated under `.arena/health-hubs-preview`, not production source. The server binds to `0.0.0.0:8080`.

Query parameters:

- `view=doctor|pharmacy|store|pharmacies|specialties|deals|medication`
- `theme=light|dark`
- `state=empty|error|loading` (omit for synthetic success)

## Browser and accessibility checks

Browser tools are intentionally isolated; no tracked APP dependency was added:

```sh
npm install --prefix .arena/visual-tools playwright @axe-core/playwright --no-audit --no-fund
npx --prefix .arena/visual-tools playwright install --with-deps chromium

PLAYWRIGHT_MODULE="$PWD/.arena/visual-tools/node_modules/playwright/index.mjs" \
ARTIFACT_DIR=.arena/health-hubs-checks \
node qa/health-hubs/check-preview.mjs

PLAYWRIGHT_MODULE="$PWD/.arena/visual-tools/node_modules/playwright/index.mjs" \
AXE_MODULE="$PWD/.arena/visual-tools/node_modules/@axe-core/playwright/dist/index.mjs" \
ARTIFACT_DIR=.arena/health-hubs-checks \
node qa/health-hubs/check-accessibility.mjs
```

The first script checks 31 cases, including both hubs × five viewport widths × two themes, frozen section order during full scrolling, search/filter drafts/profile/recent-history clearing, explicit medication interaction lookup, disabled commercial actions, empty/error/loading states, and the manual pharmacy-city filter. It checks for uncaught page errors, top-level horizontal overflow, and non-GET/HEAD requests.

The second scans both themes of both hubs at five scroll positions, plus the 320px filter sheet: 21 axe scenarios with WCAG 2 A/AA, 2.1 AA and 2.2 AA tags. It also checks a long applied filter and keyboard focus cycling inside the sheet. `incomplete` findings are retained, not silently treated as passes; screenshots are written for manual review. These tests are not a native VoiceOver/TalkBack certification.

## Production bundle checks on a 2 GB machine

Use bounded, sequential platform exports. A simultaneous `--platform all` attempt exceeded this sandbox's memory budget; it was not an application test pass.

```sh
for platform in web android ios; do
  NODE_OPTIONS=--max-old-space-size=1024 CI=1 EXPO_NO_DOTENV=1 \
  EXPO_PUBLIC_API_BASE_URL=https://build-check.invalid \
  npx expo export --platform "$platform" --max-workers 1 \
    --output-dir ".arena/health-hubs-production-$platform" || exit $?
done
```

The invalid origin is deliberate for build verification only; this is neither a deployment nor verification against a live API. Android/iOS export produces Hermes JS bundles, **not** signed APK/AAB/IPA artifacts or proof of device execution.

## Visual refinement / controlled pickers

The current filter sheet uses curated city/specialty radio choices instead of free text. Its fixture route is explicitly synthetic; it is **not** the pending user JSON or a production seed. Brand choices come from the received reference catalog. The accessibility sheet scenario now exercises a dynamic picker, not typing into obsolete fields.

`?motion=on` opts this isolated entry into normal motion; the default remains reduced motion for stable screenshots.

```sh
PLAYWRIGHT_MODULE="$PWD/.arena/visual-tools/node_modules/playwright/index.mjs" \
ARTIFACT_DIR=.arena/health-hubs-checks \
node qa/health-hubs/check-refinement.mjs
```

The refinement script performs 26 checks, including header/input sizing, plain empty states, white/green quick actions, three medical rows fitting one viewport, an empty three-row ranking table, actual intermediate animation colors, reduced motion, and honest empty/error/retry picker states. Native screen-reader/device validation and live DB migration/import remain separate tasks.
