import { formatPhone, phoneLink } from "@/lib/phone";

/** Tap to call, plus a Text button when the customer prefers text. */
export function PhoneActions({ phone, contact, className = "btn btn-secondary" }: { phone: string; contact?: string; className?: string }) {
  if (!phone) return null;
  const number = phoneLink(phone);
  return (
    <>
      <a href={`tel:${number}`} className={className} aria-label={`Call ${formatPhone(phone)}`}>Call</a>
      {contact === "Text" && <a href={`sms:${number}`} className={className} aria-label={`Text ${formatPhone(phone)}`}>Text</a>}
    </>
  );
}
