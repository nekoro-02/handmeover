export const metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">Legal</p>
      <h1 className="mt-2 font-editorial text-4xl text-[#141210]">Privacy Policy</h1>
      <div className="mt-8 space-y-5 text-sm leading-relaxed text-[#4E4942]">
        <p>
          HANDMEOVER collects only the information needed to run your clothing exchange
          profile: your email address for authentication, your public username and display
          name, optional city/region for local swap discovery, and your clothing size and
          style preferences.
        </p>
        <p>
          Your email address and personal garment sizes are never shown on your public
          profile. Only participants inside an accepted or pending exchange conversation
          can message one another.
        </p>
        <p>
          All database access is protected by PostgreSQL Row Level Security policies so
          only you can manage your private settings, wishlist, and listings.
        </p>
      </div>
    </div>
  );
}
