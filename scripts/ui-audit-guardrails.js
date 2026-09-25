#!/usr/bin/env node
/**
 * UI guardrails — Phase 2 unification enforcement (npm run lint:ui).
 *
 * Architectural enforcement, not developer hostility: every rule maps to a
 * canonical implementation documented in docs/ui-audit/PHASE-2-DESIGN-SYSTEM.md,
 * and every deliberate exception is either
 *   a) in the path allowlists below (with a pointer to PHASE-2-EXCEPTIONS.md), or
 *   b) marked inline with `ui-audit:allow(<rule>)` on the offending (or preceding) line.
 *
 * Exit code 1 when any violation is found.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SCAN_DIRS = ["src/features", "src/components", "src/app", "src/lib", "src/screens", "src/shared"];
const SKIP_SEGMENTS = [".test.", "__tests__", "__fixtures__"];

// Canonical token scales (kept in sync with src/constants/*).
const SPACING_SCALE = new Set([0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64]);
const RADIUS_SCALE = new Set([4, 8, 12, 16, 20, 24]);
const FONT_SCALE = new Set([11, 12, 13, 14, 16, 18, 20, 24, 28, 32, 40]);

// Documented exceptions — keep in sync with docs/ui-audit/PHASE-2-EXCEPTIONS.md.
const ALLOW_PATHS = {
  "ionicons-import": [/^src\/navigation\//, /^src\/app\/bootstrap\//],
  "safearea-import": [
    /^src\/app\//, // SafeAreaProvider foundation
    /^src\/navigation\//, // insets plumbing in navigators
    /^src\/components\/layout\/Screen\.tsx$/, // THE canonical SafeAreaView owner
  ],
  "safeareaview-usage": [
    /^src\/components\/layout\/Screen\.tsx$/, // THE canonical SafeAreaView owner
  ],
  "activity-indicator": [
    /^src\/components\/ui\/Spinner\.tsx$/,
    /^src\/components\/feedback\/LoadingState\.tsx$/,
    /^src\/components\/ui\/Button\.tsx$/,
  ],
  hex: [
    /^src\/features\/connection\/components\/QRScannerView\.tsx$/, // camera overlay (PHASE-2-EXCEPTIONS)
    /^src\/features\/progress\/testing\//, // server-shaped fixture data, not UI styling
  ],
  "font-weight": [
    /^src\/constants\//, // typography token definitions
    /^src\/theme\//, // theme carries the tokens
  ],
  "font-family": [
    /^src\/constants\//, // family registry + resolver
    /^src\/theme\//, // theme.typography.fontFamily tokens
  ],
  // P2-16 — only the semantic layer touches the platform haptics API.
  "raw-haptics": [
    /^src\/lib\/haptics\//,
  ],
  // P2-12 — raw motion numbers live in the token file and the motion
  // infrastructure; consumers use semantic tokens (motion.duration("fast")).
  "raw-motion": [
    /^src\/constants\/motion\.ts$/,
    /^src\/lib\/motion\//,
    /^src\/components\/motion\//,
    /^src\/components\/ui\/Sheet\.tsx$/, // gesture thresholds live in tokens; spring/timing configs here
    /^src\/components\/feedback\/skeleton\.tsx$/, // loading pulse loop (PHASE-2-EXCEPTIONS)
  ],
  // P2-11 — Reanimated is owned by the motion primitives + the canonical
  // Sheet; features consume AnimatedView/AnimatedPressable/useMotion instead.
  "raw-reanimated": [
    /^src\/lib\/motion\//,
    /^src\/components\/motion\//,
    /^src\/components\/ui\/Sheet\.tsx$/,
  ],
  // P4-25 — IconButton is icon-only by construction; every instance must
  // announce itself (accessibilityLabel). No file is exempt from the rule;
  // the allowlist slot exists for documentation symmetry.
  "icon-button-label": [],
};

const RULES = [
  {
    id: "ionicons-import",
    hint: "Use AppIcon (lucide) — @/src/components/ui/AppIcon. Ionicons: navigation shell + bootstrap only.",
    test: /from ["']@expo\/vector-icons/,
  },
  {
    id: "gorhom-import",
    hint: "The gorhom bottom-sheet was removed — use the canonical Sheet (@/src/components/ui/Sheet).",
    test: /@gorhom\/bottom-sheet/,
  },
  {
    id: "safearea-import",
    hint: "Use the Screen shell (@/src/components/layout/Screen). safe-area-context: app provider + navigation only.",
    test: /from ["']react-native-safe-area-context["']/,
  },
  {
    id: "safeareaview-usage",
    hint: "Do not render SafeAreaView directly — compose the Screen shell.",
    test: /<SafeAreaView/,
  },
  {
    id: "activity-indicator",
    hint: "Use Spinner (inline) / LoadingState (section) / Button loading — not raw ActivityIndicator.",
    test: /<ActivityIndicator/,
  },
  {
    id: "hex",
    hint: "Raw colors belong in the theme — use theme.colors.* (camera overlays are allowlisted).",
    test: /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/,
  },
  {
    id: "font-size",
    hint: "On-scale font sizes must use theme.typography.* — off-scale values need an inline ui-audit:allow(font-size).",
    test: (line) => {
      const m = line.match(/fontSize:\s*(\d+)/);
      return m ? FONT_SCALE.has(Number(m[1])) : false;
    },
  },
  {
    id: "spacing",
    hint: "On-scale spacing must use theme.spacing.* — off-scale values need an inline ui-audit:allow(spacing).",
    test: (line) => {
      const m = line.match(/(?:padding|margin)[A-Za-z]*:\s*(\d+)\b|gap:\s*(\d+)\b/);
      if (!m) return false;
      const v = Number(m[1] ?? m[2]);
      return v !== 0 && SPACING_SCALE.has(v);
    },
  },
  {
    id: "radius",
    hint: "On-scale radii must use theme.radius.* — off-scale values need an inline ui-audit:allow(radius).",
    test: (line) => {
      const m = line.match(/borderRadius:\s*(\d+)/);
      return m ? RADIUS_SCALE.has(Number(m[1])) : false;
    },
  },
  {
    id: "pressed-opacity",
    hint: "Pressed feedback uses theme.motion.pressed.opacity — not ad-hoc opacity literals.",
    test: (line) => /[pP]ressed["']?\s*[:&][^)]*opacity:\s*0\.\d+/.test(line) || /opacity:\s*0\.\d+[^)]*\/\/\s*pressed/.test(line),
  },
  {
    id: "raw-haptics",
    hint: "Use the semantic layer (@/src/lib/haptics — haptics.selection()/toggle()/error()/…) — never expo-haptics directly (P2 §45).",
    test: /from ["']expo-haptics["']|Haptics\.(impact|notification|selection)Async/,
  },
  {
    id: "raw-motion",
    hint: "Motion numbers are tokens — use motion.duration(\"fast\"), useMotion().spring(\"gentle\"), motion.gesture.* (P2 §44). Infrastructure is allowlisted.",
    test: (line) => /\b(duration|damping|stiffness|mass):\s*\d/.test(line),
  },
  {
    id: "raw-reanimated",
    hint: "Reanimated is motion infrastructure — features use AnimatedView/AnimatedPressable/useMotion (P2 §6). Import it only in lib/motion, components/motion, or ui/Sheet.",
    test: /from ["']react-native-reanimated["']/,
  },
];

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(p);
    else if (/\.(tsx?|jsx?)$/.test(entry.name)) yield p;
  }
}

function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join("/");
}

const violations = [];

/**
 * P4-25 — icon-button-label (block-level pass; the line rules cannot see a
 * whole JSX element). Every <IconButton …/> element must carry an explicit
 * accessibilityLabel, or an inline ui-audit:allow(icon-button-label).
 */
function auditIconButtonLabels(rel, content) {
  if (SKIP_SEGMENTS.some((seg) => rel.includes(seg))) return;
  let m;
  const re = /<IconButton\b/g;
  while ((m = re.exec(content)) !== null) {
    // Walk to the real element end tracking quotes/brackets — props contain
    // "=>", so a naive "first >" regex closes early on the fat arrow.
    const pairs = { "(": ")", "{": "}", "[": "]" };
    const stack = [];
    let quote = null;
    let end = content.length;
    for (let i = m.index; i < content.length; i += 1) {
      const ch = content[i];
      if (quote) {
        if (ch === "\\") i += 1;
        else if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") {
        quote = ch;
        continue;
      }
      if (pairs[ch]) stack.push(pairs[ch]);
      else if (stack.length && ch === stack[stack.length - 1]) stack.pop();
      else if (!stack.length && (ch === ">" || (ch === "/" && content[i + 1] === ">"))) {
        end = ch === "/" ? i + 2 : i + 1;
        break;
      }
    }
    const block = content.slice(m.index, end);
    if (block.includes("ui-audit:allow(icon-button-label)")) continue;
    if (block.includes("accessibilityLabel")) continue;
    const line = content.slice(0, m.index).split("\n").length;
    violations.push({ file: rel, line, rule: "icon-button-label", text: block.split("\n")[0].trim() });
  }
}
let scanned = 0;

for (const dir of SCAN_DIRS) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) continue;
  for (const file of walk(abs)) {
    const r = rel(file);
    if (SKIP_SEGMENTS.some((seg) => r.includes(seg))) continue;
    scanned += 1;
    const fileContent = fs.readFileSync(file, "utf8");
    auditIconButtonLabels(r, fileContent);
    const lines = fileContent.split("\n");
    lines.forEach((line, i) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("*") || trimmed.startsWith("//")) return; // comments (doc references don't count)
      for (const rule of RULES) {
        const allowedByPath = (ALLOW_PATHS[rule.id] || []).some((re) => re.test(r));
        if (allowedByPath) continue;
        const marker = `ui-audit:allow(${rule.id})`;
        const prev = lines[i - 1] || "";
        if (line.includes(marker) || prev.includes(marker)) continue;
        const hit = typeof rule.test === "function" ? rule.test(line) : rule.test.test(line);
        if (hit) {
          violations.push({ file: r, line: i + 1, rule: rule.id, text: line.trim().slice(0, 120), hint: rule.hint });
        }
      }
    });
  }
}

if (process.argv.includes("--report")) {
  console.log(`ui-audit: scanned ${scanned} files`);
}

if (violations.length) {
  console.error(`\n✖ ui-audit guardrails: ${violations.length} violation(s)\n`);
  for (const v of violations) {
    console.error(`  [${v.rule}] ${v.file}:${v.line}`);
    console.error(`    ${v.text}`);
    console.error(`    → ${v.hint}`);
    console.error(`    → add \`ui-audit:allow(${v.rule})\` + document it in docs/ui-audit/PHASE-2-EXCEPTIONS.md if intentional\n`);
  }
  process.exit(1);
} else {
  if (process.argv.includes("--report")) console.log("ui-audit: no violations");
}
