"use server";

import { markFresh } from "@/lib/fresh";
import { requireMember } from "@/lib/session";

/** Records that this person has seen a tour, so it is not shown again. */
export async function markTour(key: string) {
  const { supabase } = await requireMember(undefined, { allowTemporaryPassword: true });
  await supabase.rpc("mark_tour", { tour: key });
  await markFresh();
}

export async function replayTours() {
  const { supabase } = await requireMember(undefined, { allowTemporaryPassword: true });
  await supabase.rpc("reset_tours");
  await markFresh();
}
