import type { FieldSpec } from "@/components/form-dialog";
import type { CarRecord } from "@/lib/records";

export const vehicleFields = (v?: CarRecord): FieldSpec[] => [
  { name: "year", label: "Year", type: "number", value: v && String(v.year) },
  { name: "make", label: "Make", value: v?.make },
  { name: "model", label: "Model", value: v?.model },
  { name: "trim", label: "Trim", value: v?.trim, optional: true },
  { name: "vin", label: "VIN", value: v?.vin, optional: true },
  { name: "plate", label: "Plate", value: v?.plate, optional: true },
  { name: "mileage", label: "Mileage", type: "number", value: v && String(v.mileage), optional: !v },
];
