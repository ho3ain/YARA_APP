export function isValidTime(value?: string) {
  return !!value && value.length >= 4;
}

export function isPositiveNumber(n?: number) {
  return typeof n === "number" && n > 0;
}
