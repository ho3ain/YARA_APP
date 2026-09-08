/**
 * Frontend form validation rules — must match backend contract.
 *
 * Password rules come from api context/phase-4c/AUTHENTICATION.md §3.1.
 */

import { toPersianDigits } from "@/src/utils/digits";

/** E.164-style phone: `+[country code][number]`, 8-15 digits total. */
export const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;
export const PHONE_EXAMPLE = "+989123456789";

/** Standard email pattern. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Password: ≥8 chars, ≥1 upper, ≥1 lower, ≥1 digit, ≥1 special. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*\W).+$/;

export const PASSWORD_RULES = [
  { id: "length", label: `حداقل ${toPersianDigits(PASSWORD_MIN_LENGTH)} کاراکتر` },
  { id: "upper", label: "حداقل یک حرف بزرگ انگلیسی" },
  { id: "lower", label: "حداقل یک حرف کوچک انگلیسی" },
  { id: "digit", label: "حداقل یک عدد" },
  { id: "special", label: "حداقل یک کاراکتر خاص" },
] as const;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  return PHONE_PATTERN.test(phone.trim());
}

export function isValidPassword(password: string): boolean {
  return (
    password.length >= PASSWORD_MIN_LENGTH && PASSWORD_PATTERN.test(password)
  );
}

export type PasswordRule = (typeof PASSWORD_RULES)[number]["id"];

export function passwordRuleStatus(
  password: string,
  ruleId: PasswordRule,
): boolean {
  switch (ruleId) {
    case "length":
      return password.length >= PASSWORD_MIN_LENGTH;
    case "upper":
      return /[A-Z]/.test(password);
    case "lower":
      return /[a-z]/.test(password);
    case "digit":
      return /\d/.test(password);
    case "special":
      return /\W/.test(password);
  }
}
