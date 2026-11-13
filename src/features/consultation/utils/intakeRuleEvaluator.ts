/**
 * Deterministic Phase 2 client-side AST evaluator mirroring YARA_BACKEND
 * `ClinicalRuleEngineService`. Evaluates `visibility_rule` nodes purely over
 * current answer values/statuses and wizard context — never executes code.
 */

import type { AnswerStatus } from "@/src/lib/api/endpoints";

export interface LocalAnswerState {
  answer_status: AnswerStatus;
  value?: unknown;
}

export function evaluateVisibilityRule(
  node: Record<string, unknown> | null | undefined,
  answersByKey: Record<string, LocalAnswerState>,
  context: Record<string, unknown> = {},
): boolean {
  if (!node || typeof node !== "object") return true;
  const op = typeof node.op === "string" ? node.op.toUpperCase() : "";

  if (op === "AND") {
    const conds = Array.isArray(node.conditions) ? node.conditions : [];
    return conds.every((c) =>
      evaluateVisibilityRule(
        c as Record<string, unknown>,
        answersByKey,
        context,
      ),
    );
  }
  if (op === "OR") {
    const conds = Array.isArray(node.conditions) ? node.conditions : [];
    return conds.some((c) =>
      evaluateVisibilityRule(
        c as Record<string, unknown>,
        answersByKey,
        context,
      ),
    );
  }
  if (op === "NOT") {
    return !evaluateVisibilityRule(
      (node.condition as Record<string, unknown>) ?? null,
      answersByKey,
      context,
    );
  }

  const field = typeof node.field === "string" ? node.field : "";
  if (!field) return true;

  let status: AnswerStatus = "NOT_ANSWERED";
  let value: unknown = undefined;

  if (field.startsWith("context.")) {
    const key = field.slice("context.".length);
    value = context[key];
    status = value === undefined || value === null ? "NOT_ANSWERED" : "ANSWERED";
  } else {
    const entry = answersByKey[field];
    if (entry) {
      status = entry.answer_status;
      value = entry.value;
    }
  }

  switch (op) {
    case "IS_ANSWERED":
      return status === "ANSWERED";
    case "IS_STATUS":
      return status === node.value;
    case "EQ":
      return status === "ANSWERED" && value === node.value;
    case "NEQ":
      return status !== "ANSWERED" || value !== node.value;
    case "IN": {
      const list = Array.isArray(node.value)
        ? node.value
        : Array.isArray(node.values)
          ? node.values
          : null;
      return status === "ANSWERED" && Array.isArray(list) && list.includes(value);
    }
    case "NOT_IN": {
      const list = Array.isArray(node.value)
        ? node.value
        : Array.isArray(node.values)
          ? node.values
          : [];
      return status !== "ANSWERED" || !list.includes(value);
    }
    case "CONTAINS":
    case "INCLUDES":
      if (status !== "ANSWERED") return false;
      if (Array.isArray(value)) return value.includes(node.value);
      if (typeof value === "string" && typeof node.value === "string") {
        return value.includes(node.value);
      }
      return false;
    case "GT":
      return (
        status === "ANSWERED" &&
        typeof value === "number" &&
        typeof node.value === "number" &&
        value > node.value
      );
    case "GTE":
      return (
        status === "ANSWERED" &&
        typeof value === "number" &&
        typeof node.value === "number" &&
        value >= node.value
      );
    case "LT":
      return (
        status === "ANSWERED" &&
        typeof value === "number" &&
        typeof node.value === "number" &&
        value < node.value
      );
    case "LTE":
      return (
        status === "ANSWERED" &&
        typeof value === "number" &&
        typeof node.value === "number" &&
        value <= node.value
      );
    default:
      return true;
  }
}
