/**
 * Contract tests for the QA seed. These prove the fixture never invents an
 * owner-undecided value and that every fail-closed invariant is preserved.
 * Run: node --test qa/consultation-seed.test.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  ADMIN_PLANS,
  ATTACHMENTS,
  CATALOG,
  DEFAULT_SCENARIO_ID,
  EMERGENCY_NOTICE,
  FROZEN,
  LIFECYCLE_DEFAULTS,
  OPEN_DECISION_KEYS,
  OUT_OF_SCOPE_PATHS,
  SCENARIOS,
  buildScenarioState,
  entitlements,
  getScenario,
  scenarioCatalogue,
} from "./consultation-seed.mjs";

test("frozen owner values are exact and internally consistent", () => {
  assert.equal(FROZEN.CURRENCY, "IRR");
  assert.equal(FROZEN.IRR_PER_TOMAN, 10);
  assert.equal(FROZEN.SINGLE_PRICE_MINOR, 500000);
  assert.equal(
    FROZEN.PROVIDER_SHARE_MINOR + FROZEN.PLATFORM_SHARE_MINOR,
    FROZEN.SINGLE_PRICE_MINOR,
  );
  assert.equal(FROZEN.RESERVED_MINOR, 1000000);
  assert.equal(FROZEN.SETTLEMENT_DAYS, 14);
  assert.equal(FROZEN.INITIAL_TRIALS, 2);
  assert.deepEqual([...FROZEN.PLAN_QUOTAS], [8, 15, 20]);
  assert.deepEqual([...FROZEN.ALLOWED_MIMES], ["image/jpeg", "image/png", "application/pdf"]);
});

test("exactly the 27 owner-open keys are present, no extra invented key", () => {
  assert.equal(OPEN_DECISION_KEYS.length, 27);
  assert.equal(new Set(OPEN_DECISION_KEYS).size, 27);
  for (const key of ["pro_plan_prices", "psp_provider", "malware_scanner_vendor", "consent_legal_text", "doctor_fee_minor"]) {
    assert.ok(OPEN_DECISION_KEYS.includes(key));
  }
  const e = entitlements();
  assert.deepEqual(e.open_decisions, [...OPEN_DECISION_KEYS]);
});

test("Pro plans NEVER carry a decided price, duration or active flag", () => {
  assert.equal(ADMIN_PLANS.length, 3);
  for (const plan of ADMIN_PLANS) {
    assert.equal(plan.price_minor, null);
    assert.equal(plan.duration_days, null);
    assert.equal(plan.active, false);
    assert.equal(plan.approval_status, "awaiting_product_approval");
    assert.equal(plan.currency, "IRR");
  }
});

test("every HONEST scenario returns zero active plans (backend listPlans filters active)", () => {
  for (const scenario of SCENARIOS) {
    if (scenario.state.contractViolation) continue;
    assert.deepEqual(scenario.state.plans, [], `${scenario.id} must not invent active plans`);
  }
});

test("S18 is explicitly flagged as an invalid state, with no invented price", () => {
  const s = getScenario("S18-plans-invalid");
  assert.equal(s.state.contractViolation, true);
  assert.equal(s.state.plans.length, 3);
  for (const plan of s.state.plans) {
    assert.equal(plan.active, true);
    assert.equal(plan.price_minor, null);
    assert.equal(plan.duration_days, null);
  }
});

test("legal / emergency / SLA texts are never invented", () => {
  assert.equal(EMERGENCY_NOTICE.notice_text_fa, null);
  assert.equal(EMERGENCY_NOTICE.legal_approval_pending, true);
  assert.equal(EMERGENCY_NOTICE.automatic_emergency_detection, false);
  assert.equal(EMERGENCY_NOTICE.immediate_response_promise, false);
  assert.deepEqual(CATALOG.sla, {});
  assert.deepEqual(CATALOG.safety, {});
  assert.equal(CATALOG.forms.service_type_form, null);
  assert.deepEqual(CATALOG.forms.topic_forms, []);
  const e = entitlements();
  assert.equal(e.emergency.notice_text_fa, null);
  assert.equal(e.emergency.legal_approval_pending, true);
});

test("attachments are NEVER clean (scanner is an open decision)", () => {
  assert.ok(ATTACHMENTS.length > 0);
  for (const a of ATTACHMENTS) {
    assert.notEqual(a.scan_state, "clean");
    assert.notEqual(a.scan_status, "clean");
  }
});

test("doctor service, 501 capabilities and out-of-scope routes stay closed", () => {
  assert.equal(OUT_OF_SCOPE_PATHS.length, 10);
  assert.equal(FROZEN.CASE_STATUSES.length, 12);
  assert.deepEqual([...FROZEN.TERMINAL_CASE_STATUSES], ["completed", "cancelled", "refunded"]);
  assert.equal(CATALOG.serviceType.key, "text_consultation");
  assert.equal(CATALOG.pricing.amount_minor, FROZEN.SINGLE_PRICE_MINOR);
  assert.equal(CATALOG.pricing.provider_share_minor, FROZEN.PROVIDER_SHARE_MINOR);
});

test("all 18 scenarios exist, have unique ids and a default", () => {
  assert.equal(SCENARIOS.length, 18);
  assert.equal(new Set(SCENARIOS.map((s) => s.id)).size, 18);
  assert.ok(getScenario(DEFAULT_SCENARIO_ID));
  assert.equal(getScenario("DOES-NOT-EXIST"), null);
  assert.equal(scenarioCatalogue().length, 18);
});

test("buildScenarioState returns a deep clone (mutations cannot corrupt the seed)", () => {
  const a = buildScenarioState("S02-full");
  const b = buildScenarioState("S02-full");
  assert.equal(a.cases.length, 12);
  a.entitlements.cash_minor = 0;
  a.cases.pop();
  assert.equal(b.entitlements.cash_minor, 1500000);
  assert.equal(b.cases.length, 12);
});

test("S02 covers all 12 case statuses so every status chip is testable", () => {
  const s = getScenario("S02-full").state;
  assert.equal(s.cases.length, 12);
  assert.deepEqual(
    [...new Set(s.cases.map((c) => c.status))].sort(),
    [...FROZEN.CASE_STATUSES].sort(),
  );
});

test("S04 makes all four payment methods unavailable", () => {
  const e = getScenario("S04-no-funds").state.entitlements;
  assert.equal(e.free_trial, 0);
  assert.equal(e.pro_quota, 0);
  assert.equal(e.cash_minor, 0);
  assert.equal(e.compensatory_minor, 0);
});

test("S03 shows a real Pro quota without inventing plan/dates", () => {
  const s = getScenario("S03-pro-active").state;
  assert.equal(s.entitlements.pro_quota, 8);
  assert.equal(s.entitlements.trial_wiped_by_pro, true);
  assert.equal(s.entitlements.free_trial, 0);
  assert.equal(s.quota.eligible, true);
});

test("error scenarios carry generic `code` + domain `message` (AllExceptionsFilter shape)", () => {
  const forbidden = getScenario("S08-permission-denied").state.errors["GET /service-cases"];
  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.code, "FORBIDDEN");
  assert.equal(forbidden.message, "PERMISSION_DENIED");

  const conflict = getScenario("S12-conflict").state.errors["POST /service-cases"];
  assert.equal(conflict.status, 409);
  assert.equal(conflict.message, "ORDER_ALREADY_EXISTS_FOR_CASE");
});

test("consolidated lifecycle defaults are decided but section-1 values stay excluded", () => {
  assert.equal(LIFECYCLE_DEFAULTS.acceptance_due_minutes, 30);
  assert.equal(LIFECYCLE_DEFAULTS.response_due_minutes, 15);
  assert.equal(LIFECYCLE_DEFAULTS.chat_duration_hours, 24);
  assert.equal(LIFECYCLE_DEFAULTS.chat_warning_minutes, 60);
  assert.equal(LIFECYCLE_DEFAULTS.record_access_hours, 72);
  assert.equal(LIFECYCLE_DEFAULTS.appeal_window_hours, 72);
  assert.deepEqual([...LIFECYCLE_DEFAULTS.settlement_calendar_days], [14, 28]);
  assert.equal(LIFECYCLE_DEFAULTS.doctor_enabled, false);
  assert.equal(LIFECYCLE_DEFAULTS.doctor_fee_minor, null);
  assert.equal(LIFECYCLE_DEFAULTS.minimum_initial_top_up_minor, null);
  assert.equal(LIFECYCLE_DEFAULTS.initial_gift_credit_minor, null);
  assert.equal(LIFECYCLE_DEFAULTS.provider_platform_share, null);
  const s02 = buildScenarioState("S02-full");
  assert.equal(s02.lifecycle.endRequests.length, 1);
  assert.equal(s02.lifecycle.endRequests[0].status, "pending");
});

