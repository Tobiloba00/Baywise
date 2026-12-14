"use client";

import { EmptyState } from "@/components/ui";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="panel" role="alert">
      <EmptyState title="This page didn't load" action={<button className="btn btn-primary" onClick={() => retry()}>Try again</button>}>
        Nothing was changed. Check your connection and try again.
      </EmptyState>
    </div>
  );
}
