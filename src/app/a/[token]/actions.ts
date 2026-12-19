"use server";

import { revalidatePath } from "next/cache";
import { anonClient } from "@/lib/supabase/anon";

/** The customer's answers, one per job. The database checks the link and the jobs. */
export async function answerEstimate(token: string, answers: Record<string, "approved" | "declined">): Promise<{ error?: string }> {
  const { error } = await anonClient().rpc("customer_answer", { link_token: token, answers });
  if (error) return { error: error.code === "P0001" ? error.message : "Something went wrong. Please try again or call the shop." };
  revalidatePath(`/a/${token}`);
  return {};
}
