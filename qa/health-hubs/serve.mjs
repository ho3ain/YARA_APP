/** Same-origin isolated synthetic GET fixtures. No production imports, writes, auth or databases. */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
const root = resolve(".arena/health-hubs-preview");
const professionals = JSON.parse(
  await readFile("qa/professionals/fixtures.json", "utf8"),
);
const medication = {
  medication_id: "e05871f8-37db-4b50-a7e4-559ca799fd42",
  name: "داروی نمایشی آزمون",
  generic_name: "مادهٔ نمایشی",
  brand_name: "برند آزمایشی",
  dosage_form: "شکل دارویی آزمایشی",
  manufacturer: null,
  strength: null,
  warnings: [],
  description:
    "این رکورد صرفاً برای آزمون رابط است و اطلاعات دارویی واقعی نیست.",
  image_url: null,
  category: null,
};
const pharmacies = [
  {
    pharmacy_id: medication.medication_id,
    name: "داروخانه نمایشی آزمون",
    address: "شهر نمایشی، نشانی آزمایشی",
    latitude: "35.700000",
    longitude: "51.400000",
  },
];
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};
createServer(async (req, res) => {
  const send = (data, code = 200) => {
    if (!res.destroyed) {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    }
  };
  try {
    if (req.method !== "GET")
      return send({ message: "Synthetic QA server refuses all writes" }, 405);
    const url = new URL(req.url, "http://qa.invalid");
    const referer = new URL(req.headers.referer || "http://qa.invalid");
    const state = referer.searchParams.get("state");
    const api = /^\/(professionals|medication|pharmacy)(\/|$)/.test(
      url.pathname,
    );
    if (api && state === "error")
      return send({ message: "Synthetic QA read failure" }, 503);
    if (api && state === "loading")
      await new Promise((resolve) => setTimeout(resolve, 6000));
    if (url.pathname === "/professionals") {
      const p = url.searchParams;
      const q = p.get("q")?.toLowerCase();
      const items =
        state === "empty"
          ? []
          : professionals.filter(
              (v) =>
                (!p.get("role") || v.role === p.get("role")) &&
                (!p.get("specialty") ||
                  v.specialties.includes(p.get("specialty"))) &&
                (!p.get("city") || v.city === p.get("city")) &&
                (!q ||
                  `${v.display_name} ${v.headline}`.toLowerCase().includes(q)),
            );
      return send({
        items: Number(p.get("page")) > 1 ? [] : items,
        total: items.length,
        page: Number(p.get("page") || 1),
        limit: 20,
      });
    }
    // Explicit synthetic QA vocabulary, never a production seed or fallback.
    if (url.pathname === "/professionals/filter-options") {
      const kind = url.searchParams.get("kind");
      const page = Number(url.searchParams.get("page") || 1);
      const items =
        state === "empty" || page > 1
          ? []
          : [
              kind === "city"
                ? { key: "qa-city", label: "شهر نمایشی", value: "شهر نمایشی" }
                : {
                    key: "qa-specialty",
                    label: "مراقبت اولیه",
                    value: "مراقبت اولیه",
                  },
            ];
      return send({
        items,
        total: state === "empty" ? 0 : 1,
        page,
        limit: 100,
        hasMore: false,
      });
    }
    const match = url.pathname.match(
      /^\/professionals\/([^/]+)(?:\/media\/(avatar|banner))?$/,
    );
    if (match) {
      const item = professionals.find((p) => p.id === match[1]);
      if (!item) return send({}, 404);
      if (match[2]) {
        const file = resolve(
          "qa/professionals/assets",
          match[2] === "banner" ? "banner.webp" : `${item.role}.webp`,
        );
        res.writeHead(200, { "Content-Type": "image/webp" });
        return res.end(await readFile(file));
      }
      return send(item);
    }
    if (url.pathname === "/medication/catalog") {
      const p = url.searchParams;
      const ok =
        !p.get("q") ||
        `${medication.name} ${medication.generic_name} ${medication.brand_name}`.includes(
          p.get("q"),
        );
      const brand =
        !p.get("brand") || medication.brand_name.includes(p.get("brand"));
      return send({
        items:
          state === "empty" || !ok || !brand || Number(p.get("offset")) > 0
            ? []
            : [medication],
        total: state === "empty" || !ok || !brand ? 0 : 1,
        limit: 20,
        offset: Number(p.get("offset") || 0),
      });
    }
    if (url.pathname === `/medication/catalog/${medication.medication_id}`)
      return state === "empty" ? send({}, 404) : send(medication);
    if (url.pathname.startsWith("/medication/my/interactions/"))
      return send([]);
    if (url.pathname === "/pharmacy")
      return send({
        data: state === "empty" ? [] : pharmacies,
        total: state === "empty" ? 0 : pharmacies.length,
        page: Number(url.searchParams.get("page") || 1),
        limit: 20,
      });
    const filename = resolve(root, `.${decodeURIComponent(url.pathname)}`);
    if (filename !== root && !filename.startsWith(root + sep))
      return send({}, 403);
    let file = filename;
    try {
      if (!(await stat(file)).isFile()) file = resolve(root, "index.html");
    } catch {
      file = resolve(root, "index.html");
    }
    res.writeHead(200, {
      "Content-Type": mime[extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(await readFile(file));
  } catch {
    send({ message: "Synthetic QA server error" }, 500);
  }
}).listen(8080, "0.0.0.0", () =>
  console.log(
    "Doctor & Pharmacy hubs visual QA: port 8080, synthetic data only",
  ),
);
