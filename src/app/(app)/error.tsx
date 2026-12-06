"use client";

import Link from "next/link";
import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageMessage } from "@/components/page-message";

/** Catches a failed page inside the shell, so the sidebar stays usable and the caller can retry. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <PageMessage icon={TriangleAlert} title="This page didn't load"
      description={<>
        Usually a connection hiccup. Try again; your logged calls are saved.
        {digest && <span className="mt-1 block text-xs tabular-nums">Reference {digest}</span>}
      </>}>
      <Button onClick={() => retry()}>Try again</Button>
      <Button asChild variant="outline" className="bg-card"><Link href="/next">Go to Next lead</Link></Button>
    </PageMessage>
  );
}
