const BENGALI_DIGITS: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
};

/** Converts Bengali Unicode digits (০-৯) to ASCII digits (0-9). */
export function bengaliToEnglishDigits(value: string): string {
  return value.replace(/[০-৯]/g, (digit) => BENGALI_DIGITS[digit] ?? digit);
}

/** Filters an input string to allow Bengali/English digits and at most one decimal point. */
export function sanitizeDecimalInput(value: string): string {
  const cleaned = value.replace(/[^০-৯0-9.]/g, "");
  const dotIndex = cleaned.indexOf(".");
  if (dotIndex === -1) return cleaned;
  return cleaned.slice(0, dotIndex + 1) + cleaned.slice(dotIndex + 1).replace(/\./g, "");
}

/** Parses a number that may contain Bengali or English digits. Returns NaN for empty or invalid input. */
export function parseBengaliNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return Number.NaN;
  const normalized = bengaliToEnglishDigits(value.trim()).replace(/,/g, "");
  if (!normalized) return Number.NaN;
  return Number(normalized);
}
