"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { browserClient } from "@/lib/supabase/browser";

const tables = ["repair_orders", "jobs", "line_items", "invoices", "payments", "appointments", "parts", "work_log", "customers", "vehicles"];

/**
 * Keeps every open screen current. The database tells the browser when a row this person may see
 * changes (row level security still decides who hears what), and the page then re-reads itself.
 * Nothing polls: one open connection, and a refresh only when something actually changed.
 */
export function Live({ shopId }: { shopId: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = browserClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 400); // several changes at once become one refresh
    };

    const channel = supabase.channel(`shop-${shopId}`);
    for (const table of tables) {
      channel.on("postgres_changes", { event: "*", schema: "public", table, filter: `shop_id=eq.${shopId}` }, soon);
    }
    // The connection must carry this person's session before it subscribes, or the database
    // checks the request as a signed-out visitor and refuses the tables.
    supabase.auth.getSession().then(({ data }) => {
      if (stopped) return;
      if (data.session) supabase.realtime.setAuth(data.session.access_token);
      channel.subscribe();
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) supabase.realtime.setAuth(session.access_token);
    });

    // Catch up after a sleeping laptop or a phone left in a pocket.
    const wake = () => document.visibilityState === "visible" && soon();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", soon);
    return () => {
      stopped = true;
      clearTimeout(timer);
      listener.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", soon);
      supabase.removeChannel(channel);
    };
  }, [shopId, router]);
  return null;
}
