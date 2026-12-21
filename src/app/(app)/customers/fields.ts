import type { FieldSpec } from "@/components/form-dialog";

export const customerFields = (c?: { name: string; phone: string; email: string; contact: string }): FieldSpec[] => [
  { name: "name", label: "Name", value: c?.name },
  { name: "phone", label: "Phone", type: "tel", value: c?.phone, transform: "phone" },
  { name: "email", label: "Email", type: "email", value: c?.email, optional: true },
  { name: "contact", label: "Preferred contact", options: ["Text", "Call", "Email"], value: c?.contact },
];
