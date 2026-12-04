import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getViewerContext } from "@/lib/queries";
import { ProfileForm } from "@/components/profile/profile-form";
import { AccountPasswordSection } from "@/components/profile/account-password-section";

export const metadata = {
  title: "Profile & Settings",
};

async function SettingsContent() {
  const viewer = await getViewerContext();
  if (!viewer.userId) {
    redirect("/login?next=/settings");
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-10">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          Private Settings
        </p>
        <h1 className="font-editorial text-4xl text-[#141210]">
          Profile, Sizes & Preferences
        </h1>
      </div>

      <ProfileForm
        userId={viewer.userId}
        mode="settings"
        initialProfile={viewer.profile}
        initialPreferences={viewer.preferences}
      />

      <AccountPasswordSection email={viewer.email} />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-12">Loading settings...</div>}>
      <SettingsContent />
    </Suspense>
  );
}
