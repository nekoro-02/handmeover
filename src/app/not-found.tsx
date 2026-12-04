import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center space-y-4">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
        404
      </p>
      <h1 className="font-editorial text-4xl text-[#141210]">Page not found</h1>
      <p className="text-sm text-[#4E4942]">
        That garment or page may have been removed or moved to another hanger.
      </p>
      <Button asChild variant="primary">
        <Link href="/explore">Explore the closet</Link>
      </Button>
    </div>
  );
}
