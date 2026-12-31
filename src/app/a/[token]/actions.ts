"use server";

import { revalidatePath } from "next/cache";
import { anonClient } from "@/lib/supabase/anon";
import { createAdminClient } from "@/lib/supabase/admin";
import { EXPLAINER_MODEL, explainerConfigured, wordingHash, writeExplanation } from "@/lib/explain";

/** The customer's answers, one per job. The database checks the link and the jobs. */
export async function answerEstimate(token: string, answers: Record<string, "approved" | "declined">): Promise<{ error?: string }> {
  const { error } = await anonClient().rpc("customer_answer", { link_token: token, answers });
  if (error) return { error: error.code === "P0001" ? error.message : "Something went wrong. Please try again or call the shop." };
  revalidatePath(`/a/${token}`);
  return {};
}

export type Explained = { body?: string; urgency?: "now" | "soon" | "can_wait"; error?: string };

/** "What does this mean?": a cached answer, or a new one written on the server, within the link's and shop's limits. */
export async function explainJob(token: string, jobId: string): Promise<Explained> {
  if (!explainerConfigured() || !/^[0-9a-f-]{36}$/i.test(jobId)) return { error: "This isn't available right now." };
  const anon = anonClient();
  const first = await anon.rpc("customer_explain", { link_token: token, target_job: jobId, wording_hash: null });
  if (first.error || !first.data || !first.data.enabled) return { error: "This isn't available right now." };
  const hash = wordingHash(String(first.data.title), String(first.data.note ?? ""));
  const { data } = await anon.rpc("customer_explain", { link_token: token, target_job: jobId, wording_hash: hash });
  if (!data) return { error: "This isn't available right now." };
  if (data.cached) return { body: data.cached.body, urgency: data.cached.urgency };
  if (!data.allowed) return { error: "That's all the explanations for today. Please ask the shop." };
  const answer = await writeExplanation(String(data.title), String(data.note ?? ""));
  if (!answer) return { error: "We couldn't write an explanation just now. Please ask the shop." };
  // Kept with the server's key, after the link was checked above; the job's shop comes from the database, not the browser.
  const admin = createAdminClient();
  const job = await admin.from("jobs").select("shop_id").eq("id", jobId).maybeSingle();
  if (job.data) await admin.from("explanations").insert({ shop_id: job.data.shop_id, job_id: jobId, source_hash: hash, body: answer.body, urgency: answer.urgency, model: EXPLAINER_MODEL });
  return answer;
}
