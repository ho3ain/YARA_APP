#!/usr/bin/env node
/**
 * P5-35 — regenerate the visual DOM baselines.
 *
 * Human review first: run `npx jest visual/matrix`, READ the failing diffs,
 * confirm every change is intentional, then run this script. Approving
 * blindly defeats the entire system (visual/README.md).
 */
const { spawnSync } = require("child_process");

const result = spawnSync("npx", ["jest", "visual/matrix.test.tsx"], {
  env: { ...process.env, VISUAL_UPDATE: "1" },
  stdio: "inherit",
});
process.exit(result.status ?? 1);
