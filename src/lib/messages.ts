// Prefilled customer messages. Baywise sends nothing itself: these fill the desk's own messages app,
// or the clipboard, and the person at the desk presses send.

export type MessageKind = "estimate" | "ready" | "reminder" | "invoice" | "booking" | "service";
export const messageKinds: MessageKind[] = ["estimate", "ready", "reminder", "invoice", "booking", "service"];

export const messageName: Record<MessageKind, string> = {
  estimate: "Estimate ready",
  ready: "Ready for pickup",
  reminder: "Appointment reminder",
  invoice: "Invoice",
  booking: "Booking confirmed",
  service: "Service due",
};

export const messageDefaults: Record<MessageKind, string> = {
  estimate: "Hi {first name}, it's {shop}. The estimate for your {car} is ready. You can look it over and approve the work here: {link}\nAny questions, call us at {shop phone}.",
  ready: "Hi {first name}, your {car} is ready for pickup at {shop}. Call {shop phone} if you need anything before you come in.",
  reminder: "Hi {first name}, a reminder from {shop}: your {car} is booked in for {date} at {time}. Call {shop phone} if you need to change it.",
  invoice: "Hi {first name}, your invoice from {shop} for the {car} is ready. You can see it here: {link}\nThank you for your business.",
  booking: "Hi {first name}, {shop} here. You're booked in for {date} at {time} with your {car}. Call {shop phone} if you need to change it.",
  service: "Hi {first name}, it's {shop}. Your {car} is due for {service}. Call {shop phone} or book online: {book link}",
};

/** The blanks a template can use, with what each one turns into. */
export const messageBlanks: [string, string][] = [
  ["{first name}", "the customer's first name"],
  ["{shop}", "your shop's name"],
  ["{shop phone}", "your shop's phone"],
  ["{car}", "year, make and model"],
  ["{link}", "the customer link (estimate and invoice)"],
  ["{date}", "the appointment day"],
  ["{time}", "the appointment time"],
  ["{service}", "the service that is due"],
  ["{book link}", "your online booking page, when it is on"],
];

export type MessageValues = { firstName?: string; shop?: string; shopPhone?: string; car?: string; link?: string; date?: string; time?: string; service?: string; bookLink?: string };

/** Fills the blanks. A blank with no value is left in place so the desk sees what is missing. */
export function fillMessage(template: string, v: MessageValues) {
  const map: Record<string, string | undefined> = {
    "{first name}": v.firstName, "{shop}": v.shop, "{shop phone}": v.shopPhone, "{car}": v.car, "{link}": v.link, "{date}": v.date, "{time}": v.time,
    "{service}": v.service, "{book link}": v.bookLink,
  };
  return template.replace(/\{(first name|shop phone|shop|car|link|date|time|service|book link)\}/g, (blank) => map[blank] || blank);
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

/**
 * An sms: link that opens the messages app with the number and words filled in.
 * iPhone wants `sms:NUMBER&body=`, Android and others `sms:NUMBER?body=`. The body is fully percent-encoded,
 * so line breaks, ampersands and question marks in the message survive.
 */
export function smsHref(number: string, body: string, ios: boolean) {
  const to = number.replace(/[^\d+]/g, "");
  return `sms:${to}${ios ? "&" : "?"}body=${encodeURIComponent(body)}`;
}

export const isIos = (userAgent: string, touchPoints = 0) => /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
