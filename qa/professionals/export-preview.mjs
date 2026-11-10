/** Export the actual RN surface with synthetic visual-only data, never a login bypass. */
import fs from "node:fs";
import { spawnSync } from "node:child_process";
const original = fs.readFileSync("package.json", "utf8");
try {
  fs.writeFileSync(
    "package.json",
    JSON.stringify(
      { ...JSON.parse(original), main: "qa/professionals/preview.tsx" },
      null,
      2,
    ),
  );
  const result = spawnSync(
    "npx",
    [
      "expo",
      "export",
      "--platform",
      "web",
      "--output-dir",
      ".arena/professionals-preview",
    ],
    { stdio: "inherit", env: { ...process.env, CI: "1" } },
  );
  process.exitCode = result.status ?? 1;
} finally {
  fs.writeFileSync("package.json", original);
}
