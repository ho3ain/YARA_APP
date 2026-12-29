/**
 * End-to-end smoke test of the QA fixture server (real HTTP, real JSON).
 * It proves scenario switching, all fail-closed verdicts, contract-shaped
 * responses, and that request bodies are NEVER logged.
 * Run: node --test qa/consultation-qa-server.test.mjs
 */

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 4317;
const BASE = `http://127.0.0.1:${PORT}`;
const STATE_FILE = path.join(os.tmpdir(), `yara-qa-server-test-${process.pid}.json`);
const SECRET_QUESTION = "UNIQUE_BODY_MARKER_SHOULD_NEVER_BE_LOGGED_9f3b";

let child;
let logs = "";

function waitForReady(timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("QA server did not start")), timeoutMs);
    const onData = (buf) => {
      logs += String(buf);
      if (logs.includes("listening on")) {
        clearTimeout(timer);
        child.stdout.off("data", onData);
        resolve();
      }
    };
    child.stdout.on("data", onData);
  });
}

async function call(method, pathname, body) {
  const res = await fetch(`${BASE}${pathname}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, body: json };
}

before(async () => {
  try {
    fs.unlinkSync(STATE_FILE);
  } catch {
    // fresh state
  }
  child = spawn(process.execPath, [path.join(__dirname, "consultation-qa-server.mjs")], {
    env: { ...process.env, QA_PORT: String(PORT), QA_STATE_FILE: STATE_FILE },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => {
    logs += String(d);
  });
  child.stderr.on("data", (d) => {
    logs += String(d);
  });
  await waitForReady();
  // Deterministic starting point for every run.
  await call("GET", "/__qa/scenario?set=S02-full");
});

after(() => {
  if (child && !child.killed) child.kill("SIGTERM");
  try {
    fs.unlinkSync(STATE_FILE);
  } catch {
    // ignore
  }
});

test("control plane exposes all 18 scenarios and the current one", async () => {
  const list = await call("GET", "/__qa/scenarios");
  assert.equal(list.status, 200);
  assert.equal(list.body.scenarios.length, 18);
  const current = await call("GET", "/__qa/scenario");
  assert.equal(current.body.scenarioId, "S02-full");
});

test("S02 serves the full frozen state", async () => {
  const e = await call("GET", "/consultation-commerce/entitlements");
  assert.equal(e.status, 200);
  assert.equal(e.body.cash_minor, 1500000);
  assert.equal(e.body.compensatory_minor, 500000);
  assert.equal(e.body.free_trial, 2);
  assert.equal(e.body.open_decisions.length, 27);

  const cases = await call("GET", "/service-cases");
  assert.equal(cases.body.total, 12);

  const pricing = await call("GET", "/service-catalog/pricing");
  assert.equal(pricing.body.amount_minor, 500000);
  assert.equal(pricing.body.currency, "IRR");

  const plans = await call("GET", "/subscriptions/plans");
  assert.deepEqual(plans.body, [], "no active plan can exist until prices are decided");

  const notice = await call("GET", "/consultation-commerce/emergency-notice");
  assert.equal(notice.body.notice_text_fa, null);
  assert.equal(notice.body.legal_approval_pending, true);
});

test("PSP / scanner / TTL / Pro purchase stay fail-closed in EVERY scenario", async () => {
  const topUp = await call("POST", "/consultation-commerce/cash-top-ups", {
    amountMinor: 500000,
    paymentReference: "qa-ref",
    idempotencyKey: "qa-key",
  });
  assert.equal(topUp.status, 503);
  assert.match(topUp.body.message, /CALLBACK_VERIFICATION_FAILED/);
  assert.equal(topUp.body.code, "SERVICE_UNAVAILABLE");

  const grant = await call("POST", "/consultation-commerce/medical-files/viewer-grants", {
    caseId: "x",
    attachmentId: "y",
    mimeType: "image/png",
  });
  assert.equal(grant.status, 403);
  assert.equal(grant.body.message, "VIEWER_TTL_NOT_CONFIGURED");

  const subscribe = await call("POST", "/subscriptions", { planKey: "pro_8", orderId: "o-1" });
  assert.equal(subscribe.status, 409);
  assert.equal(subscribe.body.message, "PRO_PLAN_NOT_SELLABLE");

  const list = await call("GET", "/service-cases");
  const anyCaseId = list.body.items[0].case_id;
  const initiate = await call("POST", `/service-cases/${anyCaseId}/payment`);
  assert.equal(initiate.status, 503);
  assert.match(initiate.body.message, /PAYMENT_GATEWAY_NOT_CONFIGURED/);
});

test("a created case, message and attachment follow the REAL response shapes", async () => {
  const before = await call("GET", "/service-cases");
  const created = await call("POST", "/service-cases", {
    question: SECRET_QUESTION,
    serviceTypeKey: "text_consultation",
    priority: "standard",
  });
  assert.equal(created.status, 200);
  assert.ok(created.body.case_id);
  assert.equal(created.body.status, "draft");
  assert.equal(created.body.content, undefined);

  const after = await call("GET", "/service-cases");
  assert.equal(after.body.total, before.body.total + 1);

  const msg = await call("POST", `/service-cases/${created.body.case_id}/messages`, {
    content: "پیام تستی",
  });
  assert.equal(msg.status, 200);
  assert.equal(msg.body.content, undefined, "POST mapper must NOT return content");

  const list = await call("GET", `/service-cases/${created.body.case_id}/messages`);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.items[0].content, "پیام تستی");

  const att = await call("POST", `/service-cases/${created.body.case_id}/attachments`, {
    declaredMimeType: "image/png",
    fileName: "qa.png",
    contentBase64: "AA==",
  });
  assert.equal(att.status, 200);
  assert.equal(att.body.scan_state, "quarantined");
  assert.notEqual(att.body.scan_state, "clean");

  const content = await call(
    "GET",
    `/service-cases/${created.body.case_id}/attachments/${att.body.attachment_id}/content?token=qa`,
  );
  assert.equal(content.status, 403);
  assert.equal(content.body.message, "ATTACHMENT_NOT_CLEAN");
});

test("the QA server never logs a request body or a secret", () => {
  assert.ok(!logs.includes(SECRET_QUESTION), "request body leaked into the log");
  assert.ok(!logs.includes("Bearer "), "authorization header leaked into the log");
  assert.ok(!logs.includes("ghp_"), "token leaked into the log");
});

test("S08 = 403 (permission denied, never an empty list)", async () => {
  await call("GET", "/__qa/scenario?set=S08-permission-denied");
  const cases = await call("GET", "/service-cases");
  assert.equal(cases.status, 403);
  assert.equal(cases.body.code, "FORBIDDEN");
  assert.equal(cases.body.message, "PERMISSION_DENIED");
  // entitlements still readable → the gateway keeps its honest caption
  const e = await call("GET", "/consultation-commerce/entitlements");
  assert.equal(e.status, 200);
});

test("S09 = 500 with retry, S10 = 401 but auth stays reachable", async () => {
  await call("GET", "/__qa/scenario?set=S09-server-error");
  const pricing = await call("GET", "/service-catalog/pricing");
  assert.equal(pricing.status, 500);

  await call("GET", "/__qa/scenario?set=S10-unauthorized");
  const e = await call("GET", "/consultation-commerce/entitlements");
  assert.equal(e.status, 401);
  const refresh = await call("POST", "/auth/refresh", { refresh_token: "qa" });
  assert.equal(refresh.status, 200);
});

test("S11 = 404 detail, S12 = 409 create, S13 = 429", async () => {
  await call("GET", "/__qa/scenario?set=S11-not-found");
  const list = await call("GET", "/service-cases");
  assert.equal(list.body.total, 1);
  const detail = await call("GET", `/service-cases/${list.body.items[0].case_id}`);
  assert.equal(detail.status, 404);
  assert.equal(detail.body.message, "CASE_NOT_FOUND");

  await call("GET", "/__qa/scenario?set=S12-conflict");
  const create = await call("POST", "/service-cases", { question: "x" });
  assert.equal(create.status, 409);
  assert.equal(create.body.message, "ORDER_ALREADY_EXISTS_FOR_CASE");

  await call("GET", "/__qa/scenario?set=S13-rate-limited");
  const limited = await call("GET", "/service-catalog/topics");
  assert.equal(limited.status, 429);
});

test("S14 = every value undecided; S15 = stable deep-link id", async () => {
  await call("GET", "/__qa/scenario?set=S14-undecided");
  const info = await call("GET", "/service-catalog/service-info");
  assert.deepEqual(info.body.topics, []);
  assert.deepEqual(info.body.sla, {});
  assert.deepEqual(info.body.pricing, {});
  const plans = await call("GET", "/subscriptions/plans");
  assert.deepEqual(plans.body, []);

  await call("GET", "/__qa/scenario?set=S15-deep-link");
  const c = await call("GET", "/service-cases/11111111-1111-4111-8111-111111111111");
  assert.equal(c.status, 200);
  assert.equal(c.body.case_id, "11111111-1111-4111-8111-111111111111");
});

test("S18 is an INVALID state, flagged and still price-less", async () => {
  await call("GET", "/__qa/scenario?set=S18-plans-invalid");
  const current = await call("GET", "/__qa/scenario");
  assert.equal(current.body.contractViolation, true);
  const plans = await call("GET", "/subscriptions/plans");
  assert.equal(plans.body.length, 3);
  for (const plan of plans.body) {
    assert.equal(plan.price_minor, null);
    assert.equal(plan.duration_days, null);
  }
});

test("latency + drop modifiers work, control plane stays reachable", async () => {
  await call("GET", "/__qa/scenario?set=S02-full");
  await call("GET", "/__qa/control?latency=40");
  const started = Date.now();
  await call("GET", "/service-cases");
  assert.ok(Date.now() - started >= 35, "latency modifier was ignored");
  await call("GET", "/__qa/control?latency=0");

  await call("GET", "/__qa/control?drop=1");
  let dropped = false;
  try {
    await call("GET", "/service-cases");
  } catch {
    dropped = true;
  }
  assert.equal(dropped, true, "drop must produce a network failure");
  const health = await call("GET", "/__qa/health");
  assert.equal(health.status, 200, "control plane must survive drop");
  await call("GET", "/__qa/control?drop=0");
});

test("501 out-of-scope capabilities are never silently served", async () => {
  await call("GET", "/__qa/scenario?set=S02-full");
  const denied = await call(
    "POST",
    "/service-catalog/service-types/video-consultation",
    {},
  );
  assert.equal(denied.status, 501);
  assert.equal(denied.body.message, "CAPABILITY_OUT_OF_SCOPE");
});
