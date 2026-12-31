"use client";

import { useState } from "react";
import { TextCustomer } from "@/components/text-customer";
import type { MessageValues } from "@/lib/messages";
import { markReminded } from "../actions";

/** The reminder text for one row. Opening it (or copying it) marks the row "Reminded on <date>". */
export function Remind({ phone, name, template, values, vehicleId, service, due, reminded }: { phone: string; name: string; template: string; values: MessageValues; vehicleId: string; service: string; due: string; reminded: string | null }) {
  const [marked, setMarked] = useState(false);
  return (
    <TextCustomer
      phone={phone}
      name={name}
      kinds={["service"]}
      templates={{ service: template }}
      values={values}
      label={reminded || marked ? "Text again" : "Text reminder"}
      className={reminded || marked ? "btn btn-quiet" : "btn btn-secondary"}
      onOpened={() => { if (!marked) { setMarked(true); void markReminded(vehicleId, service, due); } }}
    />
  );
}
