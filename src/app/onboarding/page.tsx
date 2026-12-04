import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getViewerContext } from "@/lib/queries";
import { ProfileForm } from "@/components/profile/profile-form";

export const metadata = {
  title: "Onboarding",
};

function deriveUsername(nameOrEmail: string | null): string {
  const raw = (nameOrEmail ?? "member")
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return raw.length >= 3 ? raw.slice(0, 24) : `${raw || "member"}_swap`;
}

async function OnboardingContent() {
  const viewer = await getViewerContext();
  if (!viewer.userId) {
    redirect("/login?next=/onboarding");
  }

  const suggestedDisplayName =
    viewer.profile?.display_name ??
    viewer.authMetadata.fullName ??
    (viewer.email ? viewer.email.split("@")[0] : "");
  const suggestedUsername =
    viewer.profile?.username ??
    deriveUsername(viewer.authMetadata.fullName ?? viewer.email);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="mb-8 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          Welcome to HANDMEOVER
        </p>
        <h1 className="font-editorial text-4xl text-[#141210]">
          Build your wardrobe profile
        </h1>
        <p className="text-sm text-[#4E4942]">
          Confirm your public handle, optional city, and fit preferences. You can update or
          complete optional fields anytime in settings.
        </p>
      </div>

      <ProfileForm
        userId={viewer.userId}
        mode="onboarding"
        initialProfile={viewer.profile}
        initialPreferences={viewer.preferences}
        suggestedDisplayName={suggestedDisplayName}
        suggestedUsername={suggestedUsername}
        suggestedAvatarUrl={viewer.authMetadata.avatarUrl}
      />
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-12">Loading...</div>}>
      <OnboardingContent />
    </Suspense>
  );
}
