import Link from "next/link";
import { FormDialog } from "@/components/form-dialog";
import { carName, listCustomers } from "@/lib/records";
import { concerns } from "@/lib/suggest";
import { createOrder } from "./actions";

/** The "New repair order" button. Without a vehicle on file there is nothing to open one on. */
export async function NewOrder({ today, open = false }: { today: string; open?: boolean }) {
  const customers = await listCustomers();
  const vehicles = customers.flatMap((c) => c.cars.map((v) => ({ value: v.id, label: `${c.name}, ${carName(v)}${v.plate ? ` (${v.plate})` : ""}` })));
  if (!vehicles.length) return <Link href="/customers" className="btn btn-primary">Add a customer and vehicle</Link>;
  return (
    <FormDialog
      trigger="New repair order"
      title="New repair order"
      submit="Create"
      variant="primary"
      startOpen={open}
      action={createOrder}
      fields={[
        { name: "vehicle", label: "Customer and vehicle", options: vehicles, pick: true },
        { name: "concern", label: "Customer concern", type: "textarea", placeholder: "What did the customer report?", chips: concerns },
        { name: "mileage", label: "Mileage in", type: "number" },
        { name: "date", label: "Promised date", type: "date", value: today },
        { name: "time", label: "Promised time", type: "time", value: "17:00" },
      ]}
    />
  );
}
