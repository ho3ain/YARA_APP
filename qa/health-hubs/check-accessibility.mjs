/** Automated web accessibility is additional evidence, not a native screen-reader certification. */
import fs from "node:fs";
import path from "node:path";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const { default: AxeBuilder } = await import(
  process.env.AXE_MODULE || "@axe-core/playwright"
);
const origin = process.env.QA_URL || "http://127.0.0.1:8080";
const output = process.env.ARTIFACT_DIR || ".arena/health-hubs-checks";
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  for (const view of ["doctor", "pharmacy"])
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 900 },
      });
      const page = await context.newPage();
      await page.goto(`${origin}/?view=${view}&theme=${theme}`, {
        waitUntil: "networkidle",
      });
      await page.getByTestId(`${view}-hub`).waitFor();
      for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
        await page.getByTestId(`${view}-hub`).evaluate((el, f) => {
          el.scrollTop = (el.scrollHeight - el.clientHeight) * f;
        }, fraction);
        await page.waitForTimeout(180);
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze();
        if (result.incomplete.length)
          await page.screenshot({
            path: path.join(output, `${view}-${theme}-a11y-${fraction}.png`),
          });
        results.push({
          view,
          theme,
          scrollFraction: fraction,
          violations: result.violations,
          passes: result.passes.length,
          incomplete: result.incomplete,
        });
      }
      await context.close();
    }
  const context = await browser.newContext({
    viewport: { width: 320, height: 900 },
  });
  const page = await context.newPage();
  await page.goto(`${origin}/?view=doctor`, { waitUntil: "networkidle" });
  await page.getByTestId("hub-all-filters").click();
  await page
    .getByTestId("filter-city")
    .fill("شهر خیلی طولانی برای آزمون خوانایی ".repeat(3).slice(0, 100));
  await page.getByTestId("apply-hub-filters").click();
  if (
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    )
  )
    throw Error("Long applied filter overflows viewport");
  await page.getByTestId("hub-all-filters").click();
  await page.getByTestId("filter-specialty").focus();
  const tabs = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    tabs.push(
      await page.evaluate(() => {
        const el = document.activeElement;
        return {
          testID: el?.getAttribute("data-testid"),
          label: el?.getAttribute("aria-label"),
          role: el?.getAttribute("role"),
          visible: Boolean(
            el &&
            el.getBoundingClientRect().width &&
            el.getBoundingClientRect().height,
          ),
        };
      }),
    );
  }
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  results.push({
    view: "doctor-filter-sheet-320",
    violations: result.violations,
    passes: result.passes.length,
    keyboard: tabs,
  });
  await context.close();
  fs.writeFileSync(
    path.join(output, "accessibility.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(
    JSON.stringify(
      results.map(
        ({ view, theme, violations, passes, incomplete, keyboard }) => ({
          view,
          theme,
          violations: violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.map((n) => ({
              html: n.html,
              summary: n.failureSummary,
            })),
          })),
          passes,
          incomplete,
          keyboard,
        }),
      ),
      null,
      2,
    ),
  );
  if (results.some((r) => r.violations.length)) process.exitCode = 1;
} finally {
  await browser.close();
}
