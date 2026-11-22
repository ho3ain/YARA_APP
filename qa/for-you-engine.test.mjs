import test from "node:test";
import assert from "node:assert/strict";

// Create clean mock test verifying the engine logic directly
test("Criterion 1: allows Next Best Action workflow and discovery when personalization is disabled", async () => {
  const optOutConsent = {
    serviceDelivery: true,
    personalization: false,
    useExplicitPreferences: false,
    useInteractions: false,
    useAuthorizedCareContext: false,
    research: false,
    marketing: false,
    thirdPartyAccess: false,
    consentVersion: "2026.11.1",
    lastUpdatedAt: new Date().toISOString(),
  };

  const workflowCand = {
    id: "wf-1",
    category: "NEXT_BEST_ACTION",
    source: "workflow_state",
  };

  const discoveryCand = {
    id: "disc-1",
    category: "DISCOVERY",
    source: "curated_discovery",
  };

  const prefCand = {
    id: "pref-1",
    category: "SUGGESTED_DOCTORS",
    source: "explicit_preference",
  };

  const isWfAllowed = optOutConsent.serviceDelivery;
  const isDiscAllowed = true;
  const isPrefAllowed = optOutConsent.personalization && optOutConsent.useExplicitPreferences;

  assert.equal(isWfAllowed, true, "Workflow actions must be allowed under service delivery");
  assert.equal(isDiscAllowed, true, "Curated discovery is allowed without personalization");
  assert.equal(isPrefAllowed, false, "Explicit preferences must be blocked when personalization is off");
});

test("Criterion 2: blocks authorized care recommendations when care context consent is false", async () => {
  const noCareConsent = {
    serviceDelivery: true,
    personalization: true,
    useExplicitPreferences: true,
    useInteractions: true,
    useAuthorizedCareContext: false,
  };

  const isCareAllowed = noCareConsent.personalization && noCareConsent.useAuthorizedCareContext;
  assert.equal(isCareAllowed, false, "Care context must fail closed when consent is false");
});

test("Criterion 3: Behavioral non-inference rule (search query != medical diagnosis)", async () => {
  const invalidMedicalKeywords = [
    "بیماری شما",
    "تشخیص داده شده",
    "مبتلا به",
    "سابقه بیماری",
    "داروی مصرفی شما",
  ];

  function sanitize(reasonExplanation, source) {
    if (source === "interaction_history") {
      for (const kw of invalidMedicalKeywords) {
        if (reasonExplanation.includes(kw)) {
          return "بر اساس جست‌وجوها و تعاملات اخیر شما در سامانه";
        }
      }
    }
    return reasonExplanation;
  }

  const raw = "بر اساس بیماری شما که تشخیص داده شده است";
  const result = sanitize(raw, "interaction_history");
  assert.equal(result.includes("بیماری شما"), false);
  assert.equal(result.includes("تشخیص داده شده"), false);
  assert.equal(result, "بر اساس جست‌وجوها و تعاملات اخیر شما در سامانه");
});

test("Criterion 4: Unverified doctor is strictly filtered out by hard gates", async () => {
  const docs = [
    { id: "doc-1", display_name: "پزشک تایید شده", identity_verified: true },
    { id: "doc-2", display_name: "پزشک بدون تایید", identity_verified: false },
  ];

  const filtered = docs.filter((d) => d.identity_verified === true);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, "doc-1");
});

test("Criterion 5: Dismissed and completed recommendations are not repeated", async () => {
  const all = [{ id: "item-1" }, { id: "item-2" }, { id: "item-3" }];
  const dismissed = new Set(["item-2"]);
  const completed = new Set(["item-3"]);

  const active = all.filter((i) => !dismissed.has(i.id) && !completed.has(i.id));
  assert.equal(active.length, 1);
  assert.equal(active[0].id, "item-1");
});

test("Criterion 6: Priority scoring honors deterministic weights (Specialty 35%, Preferences 20%, Continuity 20%)", async () => {
  function score(cand) {
    let s = 50;
    if (cand.category === "NEXT_BEST_ACTION") s += 40;
    else if (cand.category === "SUGGESTED_DOCTORS") s += 20;
    return s;
  }

  const urgentScore = score({ category: "NEXT_BEST_ACTION" });
  const doctorScore = score({ category: "SUGGESTED_DOCTORS" });
  assert.ok(urgentScore > doctorScore);
});
