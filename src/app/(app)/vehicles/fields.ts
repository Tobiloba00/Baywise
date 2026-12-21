import type { FieldSpec } from "@/components/form-dialog";
import { carMakes, carYears, modelsFor } from "@/lib/suggest";
import type { CarRecord } from "@/lib/records";

export const vehicleFields = (v?: CarRecord): FieldSpec[] => [
  { name: "year", label: "Year", value: v && String(v.year), suggest: carYears, placeholder: "2019" },
  { name: "make", label: "Make", value: v?.make, suggest: carMakes, placeholder: "Start typing, like Toy" },
  { name: "model", label: "Model", value: v?.model, suggestBy: { field: "make", lists: modelsFor }, placeholder: "Pick the make first for a short list" },
  { name: "trim", label: "Trim", value: v?.trim, optional: true },
  { name: "vin", label: "VIN", value: v?.vin, optional: true, transform: "upper" },
  { name: "plate", label: "Plate", value: v?.plate, optional: true, transform: "upper" },
  { name: "mileage", label: "Mileage", type: "number", value: v && String(v.mileage), optional: !v },
];
