/**
 * Run expo-doctor with the local proxy env vars applied.
 *
 * Why: expo-doctor downloads the app-config schema from https://exp.host
 * (a Google-fronted host) and this machine's network IP is blocked there
 * (HTTP 403 HTML instead of JSON). Routing through the local proxy fixes it.
 *
 * Requires the local proxy (xray) to be running on 127.0.0.1:10808.
 *
 * Run: npm run doctor   (extra args are passed through to expo-doctor)
 */
const { spawnSync } = require("child_process");

process.env.HTTPS_PROXY ||= "http://127.0.0.1:10808";
process.env.HTTP_PROXY ||= "http://127.0.0.1:10808";
process.env.NO_PROXY ||= "localhost,127.0.0.1";
// Node >= 24: make global fetch honor the *_PROXY env vars
process.env.NODE_USE_ENV_PROXY ||= "1";

const result = spawnSync("npx", ["expo-doctor", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: true,
});
process.exit(result.status ?? 1);
