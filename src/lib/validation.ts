export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const isBloodGroup = (value: unknown): value is BloodGroup =>
  typeof value === "string" &&
  (BLOOD_GROUPS as readonly string[]).includes(value);

export const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export type TextResult = { ok: true; value: string } | { ok: false; error: string };

export function text(value: unknown, label: string, maxLength: number): TextResult {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { ok: false, error: `${label} is required.` };
  }
  if (value.trim().length > maxLength) {
    return {
      ok: false,
      error: `${label} must be ${maxLength} characters or fewer.`,
    };
  }
  return { ok: true, value: value.trim() };
}

export const isValidDate = (value: unknown): value is string =>
  typeof value === "string" &&
  DATE_PATTERN.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/** Parses a positive integer query value; `null` means invalid. */
export const parsePositiveInteger = (
  value: unknown,
  fallback: number,
  max?: number
): number | null => {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number.parseInt(value, 10);
  if (parsed < 1 || (max !== undefined && parsed > max)) {
    return null;
  }

  return parsed;
};

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;
