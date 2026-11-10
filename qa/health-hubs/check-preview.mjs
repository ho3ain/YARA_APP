/** Browser QA against clearly labelled synthetic HTTP fixtures, not production records. */
import fs from "node:fs";
import path from "node:path";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const origin = process.env.QA_URL || "http://127.0.0.1:8080";
const artifacts = process.env.ARTIFACT_DIR || ".arena/health-hubs-checks";
fs.mkdirSync(artifacts, { recursive: true });
const expected = {
  doctor: [
    "search",
    "quickActions",
    "personalized",
    "sponsored",
    "services",
    "leaderboard",
    "featured",
    "specialties",
    "recent",
    "continue",
    "appointments",
    "trusted",
    "campaigns",
    "reviews",
    "consultations",
  ],
  pharmacy: [
    "search",
    "quickActions",
    "personalized",
    "sponsored",
    "showcase",
    "categories",
    "bestsellers",
    "trending",
    "leaderboard",
    "deals",
    "purchased",
    "buyAgain",
    "favorites",
    "brands",
    "new",
    "nearby",
    "orders",
    "reminder",
    "ask",
  ],
};
const results = [];
const browser = await chromium.launch({ headless: true });
async function open(view, width = 390, theme = "light", state = "ready") {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const errors = [];
  const writes = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (!["GET", "HEAD"].includes(r.method()))
      writes.push(r.method() + " " + r.url());
  });
  await page.goto(`${origin}/?view=${view}&theme=${theme}&state=${state}`, {
    waitUntil: state === "loading" ? "domcontentloaded" : "networkidle",
  });
  await page
    .getByText("محیط QA — حساب و همهٔ داده‌ها آزمایشی‌اند", { exact: true })
    .waitFor();
  return { page, errors, writes };
}
async function check(page, errors, writes) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth + 1,
  );
  if (overflow || errors.length || writes.length)
    throw Error(JSON.stringify({ overflow, errors, writes, url: page.url() }));
}
async function sections(page, view) {
  const list = page.getByTestId(`${view}-hub`);
  const found = [];
  for (let step = 0; step < 65; step++) {
    for (const id of await page
      .locator('[data-testid^="hub-section-"]')
      .evaluateAll((nodes) =>
        nodes.map((n) => n.dataset.testid.replace("hub-section-", "")),
      ))
      if (!found.includes(id)) found.push(id);
    const before = await list.evaluate((el) => el.scrollTop);
    await list.evaluate((el) => {
      el.scrollTop += 540;
    });
    await page.waitForTimeout(85);
    const after = await list.evaluate((el) => el.scrollTop);
    if (after === before && step > 2) {
      for (const id of await page
        .locator('[data-testid^="hub-section-"]')
        .evaluateAll((nodes) =>
          nodes.map((n) => n.dataset.testid.replace("hub-section-", "")),
        ))
        if (!found.includes(id)) found.push(id);
      break;
    }
  }
  if (JSON.stringify(found) !== JSON.stringify(expected[view]))
    throw Error(`Frozen section order ${view}: ${JSON.stringify(found)}`);
  return found.length;
}
try {
  for (const view of ["doctor", "pharmacy"])
    for (const width of [320, 390, 430, 840, 1440])
      for (const theme of ["light", "dark"]) {
        const { page, errors, writes } = await open(view, width, theme);
        await page.getByTestId(`${view}-hub`).waitFor();
        await page.screenshot({
          path: path.join(artifacts, `${view}-${width}-${theme}-top.png`),
        });
        const count = await sections(page, view);
        await page.screenshot({
          path: path.join(artifacts, `${view}-${width}-${theme}-bottom.png`),
        });
        await check(page, errors, writes);
        results.push({
          test: "responsive-frozen-sections",
          view,
          width,
          theme,
          sections: count,
          passed: true,
        });
        await page.close();
      }
  // Search, exact-city filtering, draft retention and real profile UUID navigation.
  {
    const { page, errors, writes } = await open("doctor", 320);
    await page.getByTestId("hub-search").fill("پزشک");
    await page
      .getByTestId(/^hub-professional-/)
      .first()
      .waitFor();
    await page.getByTestId("hub-all-filters").click();
    await page.getByTestId("filter-city").click();
    await page.getByTestId("reference-option-qa-city").click();
    await page.getByTestId("filter-specialty").click();
    await page.getByTestId("reference-option-qa-specialty").click();
    await page.screenshot({
      path: path.join(artifacts, "doctor-filters-320.png"),
    });
    await page.keyboard.press("Escape");
    await page.getByTestId("hub-all-filters").click();
    if (
      !(await page.getByTestId("filter-city").textContent()).includes(
        "شهر نمایشی",
      )
    )
      throw Error("Lost filter draft");
    await page.getByTestId("apply-hub-filters").click();
    await page.getByTestId("remove-filter-city").waitFor();
    await page.getByTestId("remove-filter-specialty").click();
    const profileTestID = await page
      .getByTestId(/^hub-professional-/)
      .first()
      .getAttribute("data-testid");
    await page.getByTestId(profileTestID).first().click();
    await page.getByTestId("professional-public-profile").waitFor();
    await page.getByRole("button", { name: "بازگشت", exact: true }).click();
    await page.getByTestId("doctor-hub").waitFor();
    for (
      let i = 0;
      i < 12 && !(await page.getByTestId("hub-section-recent").count());
      i++
    ) {
      await page.getByTestId("doctor-hub").evaluate((el) => {
        el.scrollTop += 500;
      });
      await page.waitForTimeout(80);
    }
    const recent = page.getByTestId("hub-section-recent");
    await recent.getByTestId(profileTestID).waitFor();
    await recent
      .getByRole("button", { name: "پاک کردن بازدیدهای این نشست", exact: true })
      .click();
    await recent
      .getByText("بازدیدهای این نشست اینجا می‌مانند", { exact: true })
      .waitFor();
    await check(page, errors, writes);
    results.push({
      test: "doctor-search-city-sheet-draft-profile-recent-clear",
      passed: true,
    });
    await page.close();
  }
  {
    const { page, errors, writes } = await open("doctor");
    const second = page.getByTestId("hub-action-secondOpinion");
    await second.scrollIntoViewIfNeeded();
    if (!(await second.isDisabled())) throw Error("Second opinion enabled");
    await page
      .getByTestId("medical-service-medicalConsultation")
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(artifacts, "doctor-main-services.png"),
    });
    await check(page, errors, writes);
    results.push({
      test: "second-opinion-disabled-medical-rail",
      passed: true,
    });
    await page.close();
  }
  {
    const { page, errors, writes } = await open("pharmacy");
    await page.getByTestId("hub-search").fill("داروی نمایشی");
    await page.getByTestId(/^hub-product-/).waitFor();
    await page.getByTestId("hub-all-filters").click();
    await page.getByTestId("filter-brand").click();
    await page
      .getByRole("radio", { name: "برند آزمایشی", exact: true })
      .click();
    await page.getByTestId("apply-hub-filters").click();
    await page
      .getByRole("button", { name: "نمایش همهٔ نتایج در فروشگاه", exact: true })
      .click();
    await page.getByTestId("yara-store").waitFor();
    await page
      .getByRole("button", { name: "مشاهده جزئیات", exact: true })
      .click();
    await page.getByTestId("check-medication-interactions").waitFor();
    await page.getByTestId("check-medication-interactions").click();
    await page
      .getByText("تداخلی در داده‌های موجود شناسایی نشد", { exact: true })
      .waitFor();
    await page.screenshot({
      path: path.join(artifacts, "medication-interactions-empty.png"),
    });
    await check(page, errors, writes);
    results.push({
      test: "pharmacy-search-brand-store-detail-explicit-interactions",
      passed: true,
    });
    await page.close();
  }
  {
    const { page, errors, writes } = await open("pharmacy");
    if ((await page.getByTestId(/^hub-action-/).count()) !== 10)
      throw Error("Missing pharmacy actions");
    for (const id of [
      "sendPrescription",
      "barcode",
      "tracking",
      "supplements",
      "reorder",
    ])
      if (!(await page.getByTestId(`hub-action-${id}`).isDisabled()))
        throw Error("Unready operation enabled: " + id);
    await check(page, errors, writes);
    results.push({
      test: "all-ten-actions-disabled-commercial-workflows",
      passed: true,
    });
    await page.close();
  }
  for (const view of ["doctor", "store"])
    for (const state of ["empty", "error", "loading"]) {
      const { page, errors, writes } = await open(view, 390, "light", state);
      if (view === "doctor") await page.getByTestId("hub-search").fill("نام");
      const text =
        state === "loading"
          ? "در حال دریافت اطلاعات"
          : state === "error"
            ? "دریافت اطلاعات انجام نشد."
            : view === "doctor"
              ? "پزشکی با این مشخصات پیدا نشد"
              : "محصول مرجعی پیدا نشد";
      if (state === "loading") await page.getByLabel(text).first().waitFor();
      else await page.getByText(text, { exact: true }).first().waitFor();
      await page.screenshot({
        path: path.join(artifacts, `${view}-${state}.png`),
      });
      await check(page, errors, writes);
      results.push({ test: "resource-state", view, state, passed: true });
      await page.close();
    }
  {
    const { page, errors, writes } = await open("pharmacies", 320);
    await page.getByText("داروخانه نمایشی آزمون", { exact: true }).waitFor();
    await page.getByTestId("pharmacy-city").fill("شهر دیگر");
    await page
      .getByText("داروخانه‌ای در این نتایج پیدا نشد", { exact: true })
      .waitFor();
    await check(page, errors, writes);
    results.push({
      test: "pharmacy-directory-manual-city-no-invented-location",
      passed: true,
    });
    await page.close();
  }
  fs.writeFileSync(
    path.join(artifacts, "results.json"),
    JSON.stringify({ passed: results.length, results }, null, 2),
  );
  console.log(JSON.stringify({ passed: results.length, results }, null, 2));
} finally {
  await browser.close();
}
