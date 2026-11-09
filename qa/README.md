# Consultation QA fixture (manual testing only)

> مستندات نهایی معماری خدمات: `docs/launch-readiness/YARA_SERVICE_HUB_EXECUTION_REPORT_FA.md`.

⚠️ **This is NOT the backend.** It is a local, in-memory HTTP fixture that speaks
the consolidated owner-document contract in the current YARA_BACKEND Working Tree, so a human can reproduce
every UI state of the consultation module without a real database, PSP or scanner.

| File | Role |
|---|---|
| `consultation-seed.mjs` | 18 deterministic scenarios + all frozen values / fixture records |
| `consultation-qa-server.mjs` | local HTTP server (binds `0.0.0.0`, default port 3099) |
| `consultation-seed.test.mjs` | 15 contract tests for the seed + lifecycle defaults |
| `consultation-qa-server.test.mjs` | 12 real-HTTP smoke tests (scenarios + fail-closed + privacy) |
| `print-lan-ip.mjs` | prints the LAN URL for a physical phone |
| `use-qa-env.mjs` | OPTIONAL: temporarily writes a clean `.env` (backs up + restores) |

## Quick start

```bash
cd YARA_APP
node --test qa/consultation-seed.test.mjs qa/consultation-qa-server.test.mjs   # 27 tests
npm run qa:consultation                                                        # start server
# open http://localhost:3099/__qa  → click a scenario
node qa/print-lan-ip.mjs
EXPO_PUBLIC_API_BASE_URL=http://<LAN-IP>:3099 npx expo start --go -c
```

Control endpoints:
`/__qa` (clickable list) · `/__qa/scenarios` · `/__qa/scenario?set=S02-full` ·
`/__qa/control?latency=3000` · `/__qa/control?drop=1` · `/__qa/control?reset=1` ·
`/__qa/health`.

## Hard rules encoded (never violated)

- IRR only; 1 toman = 10 IRR; single price 500000 IRR = 350000 + 150000.
- 2 lifetime Free Trials; Pro quotas 8/15/20; **prices and durations stay `null`**,
  so `GET /subscriptions/plans` truthfully returns `[]`. Only `S18-plans-invalid`
  (flagged `contractViolation`) returns active-but-undecided plans to test UI defence.
- Doctor structure-ready but disabled; no legal / consent / emergency text invented.
- Decided server lifecycle values (30/15/24/60/72/72 and 14/28) come from `/consultation-lifecycle/patient/policy`.
- 27 owner-open keys; pending lifecycle notices are fixture state, never a sent notification.
- `cash-top-ups`, `payment/verify`, `POST /payment`, `viewer-grants`,
  `POST /subscriptions` and direct attachment download **always fail closed**.
- Attachments are always `quarantined` / `scan_failed`, never `clean`.
- 11 out-of-scope capabilities always return 501 `CAPABILITY_OUT_OF_SCOPE`.
- Lifecycle patient endpoints (`policy`, `access`, `end-request`, `appeals`, `surveys`, `reports`) are served from fixture state.
- Error envelopes mirror `AllExceptionsFilter`: generic `code`, domain reason in
  `message` (the APP classifier reads `message`).
- Logs contain **only** `METHOD pathname scenario`. No bodies, tokens, ids or PHI.

Full step-by-step guide: `docs/launch-readiness/YARA_CONSULTATION_MANUAL_TEST_MASTER_FA.md` (the consolidated, current manual-test dossier; the old root-level seed guide is superseded).
