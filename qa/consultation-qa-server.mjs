/**
 * YARA_APP — local QA fixture SERVER for the consultation module.
 *
 * ⚠️ NOT the backend. NOT production. NOT a database. NOT an integration with
 * a real PSP / scanner / monitoring stack. It speaks the exact frozen HTTP
 * contract of `YARA_BACKEND@a9b1f70` so a human can test every UI state.
 *
 * Privacy: logs ONLY `METHOD pathname scenario`. Request bodies, questions,
 * tokens, headers and ids are NEVER logged. CORS is open for the web preview.
 *
 * Run:   node qa/consultation-qa-server.mjs
 *        QA_PORT=3099 QA_LATENCY_MS=0 node qa/consultation-qa-server.mjs
 * Open:  http://localhost:<port>/__qa        (scenario switcher)
 * Switch: http://localhost:<port>/__qa/scenario?set=S02-full
 * Latency/drop: /__qa/control?latency=3000&drop=0
 */

import http from "node:http";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

import {
  ADMIN_PLANS,
  ATTACHMENTS,
  CATALOG,
  DEFAULT_SCENARIO_ID,
  EMERGENCY_NOTICE,
  FROZEN,
  MESSAGES,
  OPEN_DECISION_KEYS,
  QA_USER,
  SCENARIOS,
  TIMELINE,
  buildScenarioState,
  scenarioCatalogue,
} from "./consultation-seed.mjs";

const PORT = Number(process.env.QA_PORT ?? 3099);
const HOST = "0.0.0.0";
const STATE_FILE =
  process.env.QA_STATE_FILE ??
  path.join(os.tmpdir(), "yara-consultation-qa-state.json");

let control = { scenarioId: DEFAULT_SCENARIO_ID, latencyMs: 0, drop: false };
try {
  const saved = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  if (saved && typeof saved === "object") control = { ...control, ...saved };
} catch {
  // No persisted QA state — start from the documented default.
}
if (!SCENARIOS.some((s) => s.id === control.scenarioId)) {
  control.scenarioId = DEFAULT_SCENARIO_ID;
}

function persistControl() {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(control), "utf8");
  } catch {
    // A read-only temp dir must never break the QA server.
  }
}

let seed = buildScenarioState(control.scenarioId);
let runtime = freshRuntime(seed);

function freshRuntime(s) {
  return {
    cases: structuredClone(s.cases),
    messages: structuredClone(s.messages),
    timeline: structuredClone(s.timeline),
    attachments: structuredClone(s.attachments),
    entitlements: structuredClone(s.entitlements),
  };
}

function setScenario(id) {
  const found = SCENARIOS.find((s) => s.id === id);
  if (!found) return false;
  control.scenarioId = id;
  seed = buildScenarioState(id);
  runtime = freshRuntime(seed);
  persistControl();
  return true;
}

// ───────────────────────────── response helpers ────────────────────────────────
function envelope({ status, code, message, pathname, details }) {
  return {
    code,
    message,
    status,
    details,
    correlation_id: randomUUID(),
    path: pathname,
    timestamp: new Date().toISOString(),
  };
}

/** Mirrors AllExceptionsFilter: generic `code`, DOMAIN reason in `message`. */
function fail(status, code, message, pathname, details) {
  return { status, payload: envelope({ status, code, message, pathname, details }) };
}

function ok(payload, status = 200) {
  return { status, payload };
}

const GENERIC = Object.freeze({
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  429: "TOO_MANY_REQUESTS",
  500: "INTERNAL_ERROR",
  501: "NOT_IMPLEMENTED",
  502: "BAD_GATEWAY",
  503: "SERVICE_UNAVAILABLE",
});

/** Fail-closed verdicts that are TRUE in the frozen backend, in ALL scenarios. */
const FAIL_CLOSED = Object.freeze({
  topUp: { status: 503, code: "SERVICE_UNAVAILABLE", message: "CALLBACK_VERIFICATION_FAILED: no PSP configured" },
  initiatePayment: { status: 503, code: "SERVICE_UNAVAILABLE", message: "PAYMENT_GATEWAY_NOT_CONFIGURED" },
  verifyPayment: { status: 503, code: "SERVICE_UNAVAILABLE", message: "CALLBACK_VERIFICATION_FAILED: signature unverified" },
  viewerGrant: { status: 403, code: "FORBIDDEN", message: "VIEWER_TTL_NOT_CONFIGURED" },
  subscribe: { status: 409, code: "CONFLICT", message: "PRO_PLAN_NOT_SELLABLE" },
  attachmentContent: { status: 403, code: "FORBIDDEN", message: "ATTACHMENT_NOT_CLEAN" },
  outOfScope: { status: 501, code: "NOT_IMPLEMENTED", message: "CAPABILITY_OUT_OF_SCOPE" },
});

// ───────────────────────────── error override matching ─────────────────────────
function scenarioError(method, pathname) {
  const errors = seed.errors ?? {};
  const key = `${method} ${pathname}`;

  if (errors[key]) return errors[key];
  if (errors[`${method} /service-catalog/*`] && pathname.startsWith("/service-catalog/")) {
    return errors[`${method} /service-catalog/*`];
  }
  if (
    errors["GET /service-cases/:id"] &&
    method === "GET" &&
    /^\/service-cases\/[^/]+$/.test(pathname)
  ) {
    return errors["GET /service-cases/:id"];
  }
  // "*" never blocks auth or the QA control plane (login must stay possible).
  if (errors["*"] && !pathname.startsWith("/auth") && !pathname.startsWith("/__qa")) {
    return errors["*"];
  }
  return null;
}

function applyScenarioError(method, pathname) {
  const e = scenarioError(method, pathname);
  if (!e) return null;
  return fail(e.status, e.code ?? GENERIC[e.status] ?? "UNKNOWN_ERROR", e.message ?? "QA error", pathname);
}

// ───────────────────────────── catalogue helpers ───────────────────────────────
function catalogServiceInfo() {
  if (seed.catalog === "minimal") {
    return {
      service_type: { id: CATALOG.serviceType.id, key: CATALOG.serviceType.key, name_fa: "", version: 1 },
      topics: [],
      intents: [],
      pricing: {},
      sla: {},
      safety: {},
    };
  }
  return {
    service_type: CATALOG.serviceType,
    topics: CATALOG.topics,
    intents: CATALOG.intents,
    pricing: CATALOG.pricing,
    sla: CATALOG.sla,
    safety: CATALOG.safety,
  };
}

function catalogItem(id) {
  const all = [CATALOG.serviceType, ...CATALOG.topics, ...CATALOG.subtopics, ...CATALOG.intents];
  return all.find((row) => row.id === id) ?? null;
}

// ───────────────────────────── route resolution ────────────────────────────────
function caseById(id) {
  return runtime.cases.find((row) => row.case_id === id) ?? null;
}

function caseResponse(row) {
  return {
    case_id: row.case_id,
    case_number: row.case_number,
    domain: row.domain,
    service_type_key: row.service_type_key,
    status: row.status,
    priority: row.priority,
    topic_id: row.topic_id,
    intent_id: row.intent_id,
    catalog_snapshot: row.catalog_snapshot,
    policy_snapshot: row.policy_snapshot,
    policy_snapshot_version: row.policy_snapshot_version,
    price_snapshot: row.price_snapshot,
    payment_id: row.payment_id,
    conversation_id: row.conversation_id,
    assigned_provider_user_id: row.assigned_provider_user_id,
    follow_up_count: row.follow_up_count,
    acceptance_due_at: row.acceptance_due_at,
    first_response_due_at: row.first_response_due_at,
    final_answer_due_at: row.final_answer_due_at,
    patient_reply_due_at: row.patient_reply_due_at,
    sla_warning_at: row.sla_warning_at,
    sla_breached_at: row.sla_breached_at,
    submitted_at: row.submitted_at,
    accepted_at: row.accepted_at,
    completed_at: row.completed_at,
    created_at: row.created_at,
  };
}

function messageResponse(row) {
  // NOTE: `content` is intentionally absent — the real POST mapper omits it.
  return {
    message_id: row.message_id,
    conversation_id: row.conversation_id,
    case_id: row.case_id,
    conversation_seq: row.conversation_seq,
    sender_user_id: row.sender_user_id,
    sender_role: row.sender_role,
    message_type: row.message_type,
    read_at: row.read_at ?? null,
    created_at: row.created_at,
  };
}

function attachmentResponse(row) {
  return {
    attachment_id: row.attachment_id,
    case_id: row.case_id,
    detected_mime_type: row.detected_mime_type,
    size_bytes: row.size_bytes,
    scan_status: row.scan_status,
    scan_state: row.scan_state,
    scan_attempts: row.scan_attempts,
    created_at: row.created_at,
  };
}

function orderResponse(caseId, method, idempotencyKey) {
  const amount =
    method === "cash" || method === "compensatory" ? FROZEN.SINGLE_PRICE_MINOR : 0;
  return {
    order_id: randomUUID(),
    case_id: caseId,
    user_id: QA_USER.user_id,
    method,
    service_type_key: "pharmacist",
    status: "entitlement_consumed",
    amount_minor: amount,
    currency: FROZEN.CURRENCY,
    policy_snapshot: { captured_at: new Date().toISOString(), hashes: { pricing: "qa" } },
    price_snapshot: {
      pricing_config_version: 1,
      amount_minor: FROZEN.SINGLE_PRICE_MINOR,
      currency: FROZEN.CURRENCY,
      provider_share_minor: FROZEN.PROVIDER_SHARE_MINOR,
      platform_share_minor: FROZEN.PLATFORM_SHARE_MINOR,
      captured_at: new Date().toISOString(),
    },
    idempotency_key: idempotencyKey,
    gateway_error_code: null,
    created_at: new Date().toISOString(),
  };
}

/** In-memory entitlement consumption — mirrors the REAL, non-PSP backend path. */
function consumeEntitlement(method) {
  const e = runtime.entitlements;
  if (method === "free_trial" && e.free_trial > 0) e.free_trial -= 1;
  if (method === "pro_quota" && e.pro_quota > 0) e.pro_quota -= 1;
  if (method === "cash") e.cash_minor = Math.max(0, e.cash_minor - FROZEN.SINGLE_PRICE_MINOR);
  if (method === "compensatory") {
    e.compensatory_minor = Math.max(0, e.compensatory_minor - FROZEN.SINGLE_PRICE_MINOR);
  }
}

function resolve(method, pathname, query, body) {
  // ── QA control plane (never blocked by scenario errors / drop) ──
  if (pathname === "/__qa" || pathname === "/__qa/") {
    if (query.get("set")) setScenario(query.get("set"));
    return { html: controlPage() };
  }
  if (pathname === "/__qa/scenarios") {
    return ok({
      default: DEFAULT_SCENARIO_ID,
      current: control.scenarioId,
      contractViolation: seed.contractViolation,
      scenarios: scenarioCatalogue(),
    });
  }
  if (pathname === "/__qa/scenario") {
    if (query.get("set")) {
      const okSet = setScenario(query.get("set"));
      if (!okSet) return fail(400, "BAD_REQUEST", "UNKNOWN_SCENARIO", pathname);
    }
    return ok({
      scenarioId: control.scenarioId,
      title: SCENARIOS.find((s) => s.id === control.scenarioId)?.title ?? "",
      contractViolation: seed.contractViolation,
      latencyMs: control.latencyMs,
      drop: control.drop,
      caseCount: runtime.cases.length,
      plans: seed.plans.length,
    });
  }
  if (pathname === "/__qa/control") {
    if (query.has("latency")) {
      const n = Number(query.get("latency"));
      control.latencyMs = Number.isFinite(n) && n >= 0 && n <= 30000 ? n : 0;
    }
    if (query.has("drop")) control.drop = query.get("drop") === "1";
    if (query.get("reset") === "1") {
      seed = buildScenarioState(control.scenarioId);
      runtime = freshRuntime(seed);
    }
    persistControl();
    return ok({ ...control, caseCount: runtime.cases.length });
  }
  if (pathname === "/__qa/health") {
    return ok({ ok: true, scenarioId: control.scenarioId, pid: process.pid });
  }

  // ── scenario-wide error overrides ──
  const forced = applyScenarioError(method, pathname);
  if (forced) return forced;

  // ── auth / bootstrap (always available so the app can reach the tabs) ──
  if (method === "POST" && pathname === "/auth/phone/request-otp") {
    return ok({ message: "QA: any 4-6 digit code is accepted" });
  }
  if (method === "POST" && pathname === "/auth/phone/verify-otp") return ok(loginResponse());
  if (method === "POST" && pathname === "/auth/dev-login") return ok(loginResponse());
  if (method === "POST" && pathname === "/auth/refresh") {
    return ok({ access_token: "qa-access", refresh_token: "qa-refresh", user: QA_USER });
  }
  if (method === "GET" && pathname === "/auth/me") return ok(QA_USER);
  if (method === "POST" && pathname === "/auth/logout") return ok({ message: "ok" });
  if (method === "GET" && pathname === "/auth/settings") {
    return ok({
      updated_at: "2026-11-07T08:00:00.000Z",
      theme: "system",
      language: "fa",
      preferences: {},
    });
  }
  if (method === "POST" && pathname.startsWith("/auth/device/")) return ok({ ok: true });
  if (method === "POST" && pathname === "/auth/register/patient") return ok(QA_USER);
  if (method === "POST" && pathname === "/auth/register/pharmacist") return ok(QA_USER);

  if (method === "GET" && pathname === "/account/app-lock") {
    return ok({
      pin_enabled: false,
      pin_scheme: "none",
      biometric_enabled: false,
      pin_set_at: null,
      consecutive_failures: 0,
      locked_until: null,
      recovery_available: false,
    });
  }
  if (method === "GET" && pathname === "/patient/profile/me") {
    return ok({
      patient_id: QA_USER.user_id,
      user_id: QA_USER.user_id,
      first_name: "آزمایش",
      last_name: "یارا",
      created_at: QA_USER.created_at,
    });
  }
  if (method === "GET" && pathname === "/patient/profile/me/with-completion") {
    return ok({ patient: {}, profile_completion: { percentage: 100, missingFields: [], isComplete: true } });
  }
  if (method === "GET" && pathname === "/notifications/preferences/me") return ok({ preferences: {} });
  if (method === "GET" && pathname === "/notifications/unread-count") return ok({ count: 0 });
  if (method === "GET" && pathname === "/health/connector") {
    return ok({ supported_data_types: [], connectors: [] });
  }
  if (method === "GET" && pathname === "/account/consents") return ok({ items: [] });
  if (method === "GET" && pathname === "/account/export/status") return ok({ status: "none" });
  if (method === "GET" && pathname === "/account/data/manifest") return ok({ items: [] });

  // ── Support tab neighbours (so the gateway renders in context) ──
  if (method === "GET" && pathname === "/support/tickets") {
    return ok({ items: [], total: 0, page: 1, limit: 50 });
  }
  if (method === "GET" && pathname === "/support/categories") return ok({ items: [] });
  if (method === "GET" && pathname === "/content/articles") {
    return ok({ items: [], page: 1, limit: 20, total: 0, has_more: false });
  }
  if (method === "GET" && pathname === "/connections") {
    return ok({ items: [], page: 1, limit: 20, total: 0, total_pages: 0 });
  }

  // ── consultation commerce (patient) ──
  if (method === "GET" && pathname === "/consultation-commerce/entitlements") {
    return ok({ ...runtime.entitlements, open_decisions: [...OPEN_DECISION_KEYS] });
  }
  if (method === "GET" && pathname === "/consultation-commerce/wallet") {
    return ok({ ...runtime.entitlements, open_decisions: [...OPEN_DECISION_KEYS] });
  }
  if (method === "GET" && pathname === "/consultation-commerce/emergency-notice") {
    return ok(EMERGENCY_NOTICE);
  }
  if (method === "POST" && pathname === "/consultation-commerce/cash-top-ups") {
    return fail(FAIL_CLOSED.topUp.status, FAIL_CLOSED.topUp.code, FAIL_CLOSED.topUp.message, pathname);
  }
  if (method === "POST" && pathname === "/consultation-commerce/medical-files/viewer-grants") {
    return fail(FAIL_CLOSED.viewerGrant.status, FAIL_CLOSED.viewerGrant.code, FAIL_CLOSED.viewerGrant.message, pathname);
  }
  if (method === "POST" && pathname === "/consultation-commerce/checkout-intents") {
    const chosen = body?.method;
    if (!FROZEN.PAYMENT_METHODS.includes(chosen)) {
      return fail(400, "BAD_REQUEST", "PAYMENT_METHOD_EXPLICIT_CHOICE_REQUIRED", pathname);
    }
    if (chosen === "doctor") {
      return fail(403, "FORBIDDEN", "DOCTOR_SERVICE_NOT_ENABLED", pathname);
    }
    const e = runtime.entitlements;
    const enough =
      chosen === "free_trial"
        ? e.free_trial > 0
        : chosen === "pro_quota"
          ? e.pro_quota > 0
          : chosen === "cash"
            ? e.cash_minor >= FROZEN.SINGLE_PRICE_MINOR
            : e.compensatory_minor >= FROZEN.SINGLE_PRICE_MINOR;
    if (!enough) return fail(409, "CONFLICT", "INSUFFICIENT_BALANCE", pathname);
    consumeEntitlement(chosen);
    return ok(orderResponse(body?.caseId ?? "unknown", chosen, body?.idempotencyKey ?? "qa"));
  }

  // ── subscriptions ──
  if (method === "GET" && pathname === "/subscriptions/plans") return ok(seed.plans);
  if (method === "POST" && pathname === "/subscriptions") {
    return fail(FAIL_CLOSED.subscribe.status, FAIL_CLOSED.subscribe.code, FAIL_CLOSED.subscribe.message, pathname);
  }

  // ── service catalog ──
  if (method === "GET" && pathname === "/service-catalog/service-info") return ok(catalogServiceInfo());
  if (method === "GET" && pathname === "/service-catalog/service-types") {
    return ok(seed.catalog === "minimal" ? [] : CATALOG.serviceType);
  }
  if (method === "GET" && pathname === "/service-catalog/topics") {
    return ok(seed.catalog === "minimal" ? [] : CATALOG.topics);
  }
  if (method === "GET" && pathname === "/service-catalog/intents") {
    return ok(seed.catalog === "minimal" ? [] : CATALOG.intents);
  }
  if (method === "GET" && pathname === "/service-catalog/forms") return ok(CATALOG.forms);
  if (method === "GET" && pathname === "/service-catalog/pricing") {
    return ok(seed.catalog === "minimal" ? {} : CATALOG.pricing);
  }
  if (method === "GET" && pathname === "/service-catalog/sla") return ok(CATALOG.sla);
  if (method === "GET" && pathname === "/service-catalog/policies") return ok(CATALOG.safety);
  if (method === "POST" && pathname === "/service-catalog/service-types/subscription") {
    return ok({
      service_type_key: "subscription",
      supported: true,
      pharmacist_only: true,
      plans: seed.plans,
    });
  }
  if (method === "POST" && /^\/service-catalog\/service-types\/(medication-review|realtime-consultation|voice-consultation|video-consultation)$/.test(pathname)) {
    return fail(501, GENERIC[501], FAIL_CLOSED.outOfScope.message, pathname);
  }
  const subtopics = pathname.match(/^\/service-catalog\/topics\/([^/]+)\/subtopics$/);
  if (method === "GET" && subtopics) {
    return ok(seed.catalog === "minimal" ? [] : CATALOG.subtopics.filter((row) => row.parent_topic_id === subtopics[1]));
  }
  const item = pathname.match(/^\/service-catalog\/([^/]+)$/);
  if (method === "GET" && item) {
    const found = catalogItem(item[1]);
    return found ? ok(found) : fail(400, GENERIC[400], "CATALOG_ITEM_NOT_FOUND", pathname);
  }

  // ── cases ──
  if (method === "GET" && pathname === "/service-cases") {
    const status = query.get("status");
    const rows = status ? runtime.cases.filter((c) => c.status === status) : runtime.cases;
    return ok({ items: rows.map(caseResponse), total: rows.length, page: 1, limit: 50 });
  }
  if (method === "POST" && pathname === "/service-cases") {
    const q = typeof body?.question === "string" ? body.question : "";
    if (!q.trim()) return fail(400, GENERIC[400], "VALIDATION_ERROR: question required", pathname);
    const created = {
      ...caseResponse({
        case_id: randomUUID(),
        case_number: `QA-NEW-${String(runtime.cases.length + 1).padStart(3, "0")}`,
        domain: "pharmacist_services",
        service_type_key: body?.serviceTypeKey ?? "text_consultation",
        status: "draft",
        priority: body?.priority ?? "standard",
        topic_id: body?.topicId ?? null,
        intent_id: body?.intentId ?? null,
        catalog_snapshot: { service_type: CATALOG.serviceType },
        policy_snapshot: {},
        policy_snapshot_version: 1,
        price_snapshot: {},
        payment_id: null,
        conversation_id: `conv-${randomUUID().slice(0, 8)}`,
        assigned_provider_user_id: null,
        follow_up_count: 0,
        acceptance_due_at: null,
        first_response_due_at: null,
        final_answer_due_at: null,
        patient_reply_due_at: null,
        sla_warning_at: null,
        sla_breached_at: null,
        submitted_at: null,
        accepted_at: null,
        completed_at: null,
        created_at: new Date().toISOString(),
        question: q,
      }),
    };
    runtime.cases.unshift(created);
    return ok(caseResponse(created));
  }

  const caseMatch = pathname.match(/^\/service-cases\/([^/]+)(?:\/(.+))?$/);
  if (caseMatch) {
    const id = caseMatch[1];
    const tail = caseMatch[2] ?? "";
    const row = caseById(id);
    if (!row) return fail(404, GENERIC[404], "CASE_NOT_FOUND", pathname);

    if (method === "GET" && tail === "") return ok(caseResponse(row));
    if (method === "PATCH" && tail === "") {
      if (typeof body?.question === "string") row.question = body.question;
      if (body?.topicId !== undefined) row.topic_id = body.topicId;
      if (body?.intentId !== undefined) row.intent_id = body.intentId;
      return ok(caseResponse(row));
    }
    if (method === "POST" && tail === "submit") {
      row.status = "awaiting_payment";
      row.submitted_at = new Date().toISOString();
      return ok({ caseId: id, status: row.status, price: row.price_snapshot });
    }
    if (method === "POST" && tail === "complete") {
      row.status = "completed";
      row.completed_at = new Date().toISOString();
      return ok(caseResponse(row));
    }
    if (method === "POST" && tail === "cancel") {
      row.status = "cancelled";
      return ok(caseResponse(row));
    }
    if (method === "POST" && tail === "feedback") {
      return ok({ feedback_id: randomUUID(), case_id: id, rating: body?.rating ?? null, created_at: new Date().toISOString() });
    }
    if (method === "GET" && tail === "timeline") {
      return ok({ items: runtime.timeline, total: runtime.timeline.length });
    }
    if (method === "GET" && tail === "assignment") return ok(seed.assignment);
    if (method === "GET" && tail === "refund-status") return ok(seed.refund);
    if (method === "GET" && tail === "payment") return ok(seed.payment);
    if (method === "POST" && tail === "payment") {
      return fail(FAIL_CLOSED.initiatePayment.status, FAIL_CLOSED.initiatePayment.code, FAIL_CLOSED.initiatePayment.message, pathname);
    }
    if (method === "POST" && tail === "payment/verify") {
      return fail(FAIL_CLOSED.verifyPayment.status, FAIL_CLOSED.verifyPayment.code, FAIL_CLOSED.verifyPayment.message, pathname);
    }
    if (method === "GET" && tail === "messages") {
      const rows = runtime.messages.filter((m) => m.case_id === id);
      return ok({ items: rows, total: rows.length });
    }
    if ((method === "POST" && tail === "messages") || (method === "POST" && tail === "follow-ups/replies")) {
      const content = typeof body?.content === "string" ? body.content : "";
      if (!content.trim()) return fail(400, GENERIC[400], "VALIDATION_ERROR: content required", pathname);
      const msg = {
        message_id: randomUUID(),
        conversation_id: row.conversation_id,
        case_id: id,
        conversation_seq: runtime.messages.length + 1,
        sender_user_id: QA_USER.user_id,
        sender_role: "patient",
        message_type: tail === "follow-ups/replies" ? "follow_up_reply" : "text",
        content,
        read_at: null,
        created_at: new Date().toISOString(),
      };
      runtime.messages.push(msg);
      return ok(messageResponse(msg));
    }
    if (method === "POST" && tail === "consents") {
      return ok({
        consent_id: randomUUID(),
        case_id: id,
        purpose: body?.purpose ?? null,
        scopes: body?.scopes ?? [],
        status: "granted",
        policy_version: "qa-1",
        granted_at: new Date().toISOString(),
        expires_at: null,
        revoked_at: null,
      });
    }
    if (method === "DELETE" && /^consents\/[^/]+$/.test(tail)) {
      return ok({ consent_id: tail.split("/")[1], status: "revoked", revoked_at: new Date().toISOString() });
    }
    if (method === "POST" && tail === "attachments") {
      const att = {
        attachment_id: randomUUID(),
        case_id: id,
        detected_mime_type: body?.declaredMimeType ?? "application/octet-stream",
        size_bytes: 0,
        scan_status: "quarantined",
        scan_state: "quarantined", // NEVER clean
        scan_attempts: 0,
        created_at: new Date().toISOString(),
      };
      runtime.attachments.push(att);
      return ok(attachmentResponse(att));
    }
    if (method === "GET" && /^attachments\/[^/]+$/.test(tail)) {
      return fail(403, GENERIC[403], "ATTACHMENT_NOT_CLEAN", pathname);
    }
    if (method === "GET" && /^attachments\/[^/]+\/content$/.test(tail)) {
      return fail(403, GENERIC[403], FAIL_CLOSED.attachmentContent.message, pathname);
    }
    if (method === "GET" && tail === "subscription") {
      return ok(
        seed.quota ?? {
          case_id: id,
          eligible: runtime.entitlements.pro_quota > 0,
          remaining_quota: runtime.entitlements.pro_quota,
          quota_consumed: false,
        },
      );
    }
    if (method === "POST" && tail === "subscription") {
      if (runtime.entitlements.pro_quota <= 0) {
        return fail(409, GENERIC[409], "NO_ACTIVE_PRO_QUOTA", pathname);
      }
      runtime.entitlements.pro_quota -= 1;
      return ok({
        consumption_id: randomUUID(),
        subscription_id: "qa-subscription",
        case_id: id,
        idempotency_key: body?.idempotencyKey ?? "qa",
        consumed_at: new Date().toISOString(),
      });
    }
    if (/^(health-records|medication-review|realtime|voice-sessions|video-sessions)/.test(tail)) {
      return fail(501, GENERIC[501], FAIL_CLOSED.outOfScope.message, pathname);
    }
  }

  // ── unknown ──
  return fail(404, GENERIC[404], "QA_FIXTURE_ROUTE_NOT_FOUND", pathname);
}

function loginResponse() {
  return { access_token: "qa-access", refresh_token: "qa-refresh", user: QA_USER };
}

// ───────────────────────────── control page ────────────────────────────────────
function controlPage() {
  const rows = scenarioCatalogue()
    .map(
      (s) => `<tr class="${s.id === control.scenarioId ? "active" : ""}">
        <td><a href="/__qa?set=${encodeURIComponent(s.id)}">${s.id}</a></td>
        <td>${s.title}${s.contractViolation ? " ⚠️" : ""}</td>
        <td>${s.description}</td>
        <td>${s.caseCount}</td>
      </tr>`,
    )
    .join("");
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<title>YARA · سناریوهای QA مشاوره</title>
<style>
body{font-family:Tahoma,Arial,sans-serif;background:#f6f5f0;color:#174a46;margin:0;padding:24px}
h1{font-size:20px} table{border-collapse:collapse;width:100%;background:#fff;font-size:13px}
td,th{border:1px solid #d9e3e0;padding:8px;text-align:right;vertical-align:top}
tr.active{background:#dff3ec;font-weight:bold} a{color:#174a46}
.note{background:#fff8e1;border:1px solid #e6c86a;padding:12px;border-radius:8px;margin:16px 0;font-size:13px}
code{background:#eee;padding:2px 5px;border-radius:4px}
</style></head><body>
<h1>سناریوهای تست دستی ماژول مشاوره — YARA_APP</h1>
<div class="note">⚠️ این یک <b>سرور QA محلی</b> است، نه بکاند واقعی و نه دادهٔ Production.
هیچ پرداخت، اسکن فایل، متن حقوقی، قیمت پلن یا خدمت پزشکی شبیهسازی موفق نشده است؛
همهٔ مسیرهای وابسته به ارائهدهنده خارجی همچنان <b>fail-closed</b>اند.
بدنهٔ درخواستها و توکنها هرگز لاگ نمیشوند.</div>
<p>سناریوی فعلی: <b>${control.scenarioId}</b> · تأخیر: <b>${control.latencyMs}ms</b> · قطع شبکه: <b>${control.drop ? "بله" : "خیر"}</b></p>
<p>کنترل: <code>/__qa/control?latency=3000</code> · <code>/__qa/control?drop=1</code> · <code>/__qa/control?reset=1</code> · <code>/__qa/scenario?set=S02-full</code></p>
<table><thead><tr><th>ID</th><th>عنوان</th><th>توضیح</th><th>پروندهها</th></tr></thead><tbody>${rows}</tbody></table>
<p style="margin-top:16px;font-size:12px;color:#555">منبع مقادیر: <code>qa/consultation-seed.mjs</code> · قرارداد: <code>YARA_BACKEND@a9b1f70</code></p>
</body></html>`;
}

// ───────────────────────────── HTTP server ─────────────────────────────────────
const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const method = (req.method ?? "GET").toUpperCase();

  // Privacy: only method + pathname + scenario. Never query values, bodies,
  // headers, tokens or IDs.
  console.log(`[qa] ${method} ${pathname} · ${control.scenarioId}`);

  if (method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  // `drop` emulates a NETWORK failure for offline tests (control plane spared).
  if (control.drop && !pathname.startsWith("/__qa")) {
    req.socket.destroy();
    return;
  }

  let raw = "";
  req.on("data", (chunk) => {
    raw += chunk;
  });
  req.on("end", () => {
    let body = {};
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      body = {};
    }

    const finish = () => {
      let result;
      try {
        result = resolve(method, pathname, url.searchParams, body);
      } catch (err) {
        result = fail(500, GENERIC[500], "QA_FIXTURE_INTERNAL_ERROR", pathname);
        console.error(`[qa] internal error: ${String(err?.message ?? err)}`);
      }
      const headers = { ...corsHeaders() };
      if (result.html) {
        headers["Content-Type"] = "text/html; charset=utf-8";
        res.writeHead(200, headers);
        res.end(result.html);
        return;
      }
      headers["Content-Type"] = "application/json; charset=utf-8";
      headers["X-Request-Id"] = result.payload?.correlation_id ?? randomUUID();
      res.writeHead(result.status, headers);
      res.end(JSON.stringify(result.payload));
    };

    if (control.latencyMs > 0) setTimeout(finish, control.latencyMs);
    else finish();
  });
});

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization,Idempotency-Key,X-Request-Id,X-QA-Scenario",
    "Cache-Control": "no-store",
  };
}

server.listen(PORT, HOST, () => {
  console.log(`[qa] YARA consultation QA fixture listening on http://${HOST}:${PORT}`);
  console.log(`[qa] control page: http://localhost:${PORT}/__qa`);
  console.log(`[qa] scenario: ${control.scenarioId} (state file: ${STATE_FILE})`);
  console.log("[qa] NOT the backend · NOT production · fail-closed PSP/scanner/legal");
});
