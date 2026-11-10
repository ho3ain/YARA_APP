import fs from "node:fs";
import path from "node:path";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const origin = process.env.QA_URL || "http://127.0.0.1:8080";
const output = process.env.ARTIFACT_DIR || ".arena/health-hubs-refinement";
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = [];
function assert(ok, name, details) {
  if (!ok) throw Error(name + ": " + JSON.stringify(details));
  results.push({ name, passed: true, details });
}
async function open(params, width = 390) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin + "/?" + params, { waitUntil: "networkidle" });
  return { page, errors };
}
async function position(page, id) {
  await page.getByTestId(id).evaluate((el) => {
    const list = el.closest('[data-testid="doctor-hub"]');
    list.scrollTop +=
      el.getBoundingClientRect().top - list.getBoundingClientRect().top - 16;
  });
  await page.waitForTimeout(180);
}
async function samples(locator, activate) {
  return locator.evaluate(async (el, activate) => {
    const surface =
      el.tagName === "INPUT" ? el.parentElement : el.firstElementChild;
    const colors = [getComputedStyle(surface).backgroundColor];
    if (activate === "focus") el.focus();
    else el.click();
    for (let i = 0; i < 24; i++) {
      await new Promise(requestAnimationFrame);
      colors.push(getComputedStyle(surface).backgroundColor);
    }
    return [...new Set(colors)];
  }, activate);
}
try {
  for (const view of ["doctor", "pharmacy"]) {
    const { page, errors } = await open("view=" + view);
    const title = page.getByText(
      view === "doctor" ? "خدمات پزشک" : "خدمات داروساز",
      { exact: true },
    );
    assert(
      (await title.evaluate((el) => getComputedStyle(el).fontSize)) === "18px",
      view + "-wizard-heading",
    );
    assert(
      (await page
        .getByTestId("hub-section-search")
        .getByRole("heading")
        .count()) === 0,
      view + "-search-title-removed",
    );
    assert(
      (await page
        .getByTestId("hub-section-quickActions")
        .getByRole("heading")
        .count()) === 0,
      view + "-quick-heading-removed",
    );
    const input = page.getByTestId("hub-search");
    const search = await input.evaluate((el) => ({
      font: getComputedStyle(el).fontSize,
      height: el.parentElement.getBoundingClientRect().height,
      border: getComputedStyle(el.parentElement).borderWidth,
    }));
    assert(
      search.font === "14px" && search.height >= 60 && search.border === "0px",
      view + "-simple-tall-search",
      search,
    );
    for (const id of ["personalized", "sponsored"])
      assert(
        (await page
          .getByTestId("hub-section-" + id)
          .locator("svg")
          .count()) === 0,
        view + "-" + id + "-plain-text-only",
      );
    if (view === "doctor") {
      const ready = await page
        .getByTestId("hub-action-nearDoctor")
        .evaluate((el) => getComputedStyle(el).backgroundColor);
      const locked = await page
        .getByTestId("hub-action-lab")
        .evaluate((el) => getComputedStyle(el).backgroundColor);
      assert(
        ready === "rgb(255, 255, 255)" && locked !== ready,
        "available-white-unavailable-green",
        { ready, locked },
      );
      await position(page, "hub-section-services");
      const boxes = [];
      for (const id of ["medicalConsultation", "appointment", "homeVisit"])
        boxes.push(
          await page.getByTestId("medical-service-" + id).boundingBox(),
        );
      assert(
        boxes.every((b) => b && b.y >= 70 && b.y + b.height <= 900) &&
          new Set(boxes.map((b) => b.x)).size === 1,
        "three-medical-rows-fit-one-viewport",
        boxes,
      );
      await page.screenshot({
        path: path.join(output, "medical-three-rows.png"),
      });
      await position(page, "hub-section-leaderboard");
      assert(
        (await page.getByTestId(/^ranking-empty-row-/).count()) === 3,
        "ranking-exactly-three-empty-rows",
      );
      await page.screenshot({
        path: path.join(output, "ranking-empty-table.png"),
      });
    }
    assert(errors.length === 0, view + "-no-pageerrors", errors);
    await page.close();
  }
  {
    const { page } = await open("view=doctor&motion=on");
    const colors = await samples(page.getByTestId("hub-search"), "focus");
    if (
      (await page
        .getByTestId("hub-search")
        .evaluate((el) => getComputedStyle(el).outlineStyle)) === "auto"
    )
      throw Error("Unexpected inner browser focus outline");
    assert(colors.length > 2, "search-smooth-intermediate-colors", colors);
    await page.screenshot({ path: path.join(output, "search-focused.png") });
    await position(page, "hub-section-leaderboard");
    const tabColors = await samples(page.getByTestId("ranking-tab-1"), "click");
    assert(
      tabColors.length > 2,
      "ranking-smooth-intermediate-colors",
      tabColors,
    );
    assert(
      (await page
        .getByTestId("ranking-tab-1")
        .getAttribute("aria-selected")) === "true",
      "ranking-selected-state-on-web",
    );
    await page.close();
  }
  {
    const { page } = await open("view=doctor");
    const colors = await samples(page.getByTestId("hub-search"), "focus");
    assert(
      colors.length <= 2,
      "reduced-motion-no-intermediate-animation",
      colors,
    );
    await page.close();
  }
  for (const state of ["empty", "error"]) {
    const { page } = await open("view=doctor&state=" + state, 320);
    let reads = 0;
    page.on("request", (r) => {
      if (r.url().includes("/professionals/filter-options")) reads++;
    });
    await page.getByTestId("hub-all-filters").click();
    assert(
      (await page.getByTestId("sheet-close").count()) === 0,
      "filter-no-close-icon-" + state,
    );
    await page.getByTestId("filter-city").click();
    if (state === "empty")
      await page
        .getByText("هنوز گزینه‌ای برای انتخاب ثبت نشده است.", { exact: true })
        .waitFor();
    else {
      await page
        .getByRole("dialog")
        .getByText("دریافت اطلاعات انجام نشد.", { exact: true })
        .waitFor();
      const before = reads;
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "تلاش مجدد", exact: true })
        .click();
      await page.waitForTimeout(250);
      assert(reads > before, "picker-real-retry");
    }
    assert(
      (await page.getByRole("radio").count()) === 0,
      "no-fabricated-options-" + state,
    );
    await page.screenshot({
      path: path.join(output, "picker-" + state + ".png"),
    });
    await page.close();
  }
  fs.writeFileSync(
    path.join(output, "refinement-results.json"),
    JSON.stringify({ passed: results.length, results }, null, 2),
  );
  console.log(JSON.stringify({ passed: results.length, results }, null, 2));
} finally {
  await browser.close();
}
