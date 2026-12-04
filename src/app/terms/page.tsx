export const metadata = {
  title: "Terms of Community",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">Legal</p>
      <h1 className="mt-2 font-editorial text-4xl text-[#141210]">Terms of Community</h1>
      <div className="mt-8 space-y-5 text-sm leading-relaxed text-[#4E4942]">
        <p>
          By participating in HANDMEOVER, you confirm that you own the garments you list
          for exchange, that your listings do not infringe intellectual property or safety
          standards, and that you will honour confirmed swaps in good faith.
        </p>
        <p>
          Accounts that attempt to sell items, harass members, or misrepresent garments
          may be suspended or removed by moderators.
        </p>
      </div>
    </div>
  );
}
