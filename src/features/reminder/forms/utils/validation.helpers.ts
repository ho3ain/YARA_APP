import { isValidTimeString } from "./timeAdapter";

/** A usable `"HH:mm"` — not merely a 4-character string. */
export function isValidTime(value?: string) {
  return isValidTimeString(value);
}

export function isPositiveNumber(n?: number) {
  return typeof n === "number" && n > 0;
}
