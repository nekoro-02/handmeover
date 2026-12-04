import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getViewerContext } from "@/lib/queries";
import { ListingForm } from "@/components/listings/listing-form";

export const metadata = {
  title: "Add Clothing Item",
};

async function NewListingContent() {
  const viewer = await getViewerContext();
  if (!viewer.userId) redirect("/login?next=/closet/new");
  if (!viewer.profile?.onboarding_completed) redirect("/onboarding");

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          My Closet
        </p>
        <h1 className="font-editorial text-4xl text-[#141210]">List a garment</h1>
        <p className="text-sm text-[#4E4942]">
          Clear lighting, accurate sizing, and honest wear notes lead to better swaps.
        </p>
      </div>

      <ListingForm
        userId={viewer.userId}
        defaultCity={viewer.profile.city}
        defaultRegion={viewer.profile.region}
      />
    </div>
  );
}

export default function NewListingPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-10">Loading...</div>}>
      <NewListingContent />
    </Suspense>
  );
}
