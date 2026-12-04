"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center space-y-4">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
        Unexpected Error
      </p>
      <h1 className="font-editorial text-3xl text-[#141210]">
        Something went wrong on this page
      </h1>
      <p className="text-sm text-[#4E4942]">
        {error.message || "An unexpected error occurred while loading your wardrobe."}
      </p>
      <div className="flex gap-3 pt-2">
        <Button type="button" variant="accent" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </div>
  );
}
