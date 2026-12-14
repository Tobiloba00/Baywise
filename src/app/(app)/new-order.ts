import type { FieldSpec } from "@/components/form-dialog";

export const newOrderFields = (vehicles: string[]): FieldSpec[] => [
  { name: "vehicle", label: "Customer and vehicle", options: vehicles },
  { name: "concern", label: "Customer concern", type: "textarea", placeholder: "What did the customer report?" },
  { name: "mileage", label: "Mileage in", type: "number" },
  { name: "date", label: "Promised date", type: "date" },
  { name: "time", label: "Promised time", type: "time" },
];
