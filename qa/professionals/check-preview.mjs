import fs from "node:fs";
import path from "node:path";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const artifactDir = process.env.ARTIFACT_DIR || ".arena/professionals-qa";
const origin = process.env.QA_URL || "http://127.0.0.1:8080";
fs.mkdirSync(artifactDir, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true });
  const checks = [];
  for (const width of [320, 390, 840, 1440])
    for (const theme of ["light", "dark"])
      for (const role of ["doctor", "pharmacist"]) {
        const page = await browser.newPage({
          viewport: { width, height: 900 },
          deviceScaleFactor: 1,
        });
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(`${origin}/?theme=${theme}&role=${role}`, {
          waitUntil: "networkidle",
        });
        await page.getByTestId("professional-public-profile").waitFor();
        await page.evaluate(() => document.fonts.ready);
        const layout = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          images: [...document.images].map((i) => ({
            src: i.src.split("/").slice(-2).join("/"),
            ok: i.complete && i.naturalWidth > 0,
          })),
          text: document.body.innerText,
        }));
        if (
          layout.overflow ||
          errors.length ||
          layout.images.some((i) => !i.ok)
        )
          throw Error(JSON.stringify({ width, theme, role, errors, layout }));
        if (
          role === "doctor" &&
          layout.text.includes("مشاوره با تیم داروسازان")
        )
          throw Error("Doctor consultation action leaked");
        await page.screenshot({
          path: path.join(
            artifactDir,
            `professional-${role}-${theme}-${width}.png`,
          ),
          fullPage: true,
        });
        if (width === 390) {
          const bottom =
            role === "doctor"
              ? page.getByText(/این صفحه برای معرفی پزشک/)
              : page.getByText("مشاوره با تیم داروسازان", { exact: true });
          await bottom.scrollIntoViewIfNeeded();
          await page.screenshot({
            path: path.join(
              artifactDir,
              `professional-${role}-${theme}-390-bottom.png`,
            ),
          });
        }
        checks.push({
          surface: "profile",
          width,
          theme,
          role,
          overflow: false,
          images: layout.images.length,
        });
        await page.close();
      }
  for (const role of ["doctor", "pharmacist"]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 900 },
    });
    await page.goto(`${origin}/?view=directory&role=${role}`, {
      waitUntil: "networkidle",
    });
    const row = page.getByTestId(/^professional-row-/);
    await row.waitFor();
    await row.click();
    await page.getByTestId("professional-public-profile").waitFor();
    if (
      !(await page
        .getByText(
          role === "doctor" ? "پروفایل نمایشی پزشک" : "پروفایل نمایشی داروساز",
          { exact: true },
        )
        .isVisible())
    )
      throw Error("Wrong selected profile");
    checks.push({
      surface: "directory-to-selected-profile",
      role,
      passed: true,
    });
    await page.close();
  }
  for (const state of ["empty", "error"]) {
    const page = await browser.newPage({
      viewport: { width: 320, height: 900 },
    });
    await page.goto(`${origin}/?view=directory&state=${state}`, {
      waitUntil: "networkidle",
    });
    await page
      .getByText(
        state === "empty"
          ? "هنوز متخصصی در این فهرست نیست"
          : "فهرست متخصصان دریافت نشد.",
        { exact: true },
      )
      .waitFor();
    if (await page.getByTestId(/^professional-row-/).count())
      throw Error("Synthetic success on error/empty");
    checks.push({ surface: "directory-state", state, passed: true });
    await page.close();
  }
  fs.writeFileSync(
    path.join(artifactDir, "professional-responsive-checks.json"),
    JSON.stringify(checks, null, 2),
  );
  console.log(JSON.stringify({ passed: checks.length, checks }, null, 2));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
