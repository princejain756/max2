// Centralized Maninfini Pro phone allowlist helper

const ALLOWLIST_LAST10 = new Set<string>([
  // Normalized to last 10 digits
  "9741266370",
  "9108411577",
  "8005634678",
  "9845074004",
  "6360753004",
]);

export function normalizeToLast10(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = String(phone).replace(/\D+/g, "");
  if (digits.length <= 10) return digits.padStart(10, digits); // best effort
  return digits.slice(-10);
}

export function isProPhoneAllowlisted(phone?: string | null): boolean {
  const last10 = normalizeToLast10(phone);
  if (!last10) return false;
  return ALLOWLIST_LAST10.has(last10);
}


