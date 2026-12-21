/** US phone numbers as (555) 123-4567. Partial input stays partial, so it works while typing. */
export const formatPhone = (raw: string) => {
  const d = raw.replace(/\D/g, "").replace(/^1(?=\d{10})/, "").slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
};

/** What to store and show: a full US number is formatted; anything else (an extension, a foreign number) is left as typed. */
export const tidyPhone = (raw: string) => {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return digits.length === 10 && /^[\d\s()+.-]+$/.test(trimmed) ? formatPhone(digits) : trimmed;
};

/** For tel: and sms: links. */
export const phoneLink = (raw: string) => raw.replace(/[^\d+]/g, "");
