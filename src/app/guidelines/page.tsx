export const metadata = {
  title: "Exchange Guidelines",
};

export default function GuidelinesPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
        Community Charter
      </p>
      <h1 className="mt-2 font-editorial text-4xl text-[#141210]">
        HANDMEOVER Exchange Guidelines
      </h1>
      <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#4E4942]">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#141210]">1. Barter only — never money</h2>
          <p>
            HANDMEOVER is strictly a garment-for-garment exchange platform. Do not ask
            for cash top-ups, bank transfers, gift cards, or payment links in listings,
            proposals, or chat.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#141210]">2. Honest condition & sizing</h2>
          <p>
            Photograph real garments in clear daylight and disclose flaws such as pulls,
            repairs, alterations, or missing buttons. Accurate descriptions build trust
            across every swap.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#141210]">3. Clean, ready-to-wear pieces</h2>
          <p>
            Ensure every garment is freshly laundered or dry-cleaned before handover.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#141210]">4. Safe handovers</h2>
          <p>
            For in-person swaps, meet in well-lit public places during daytime hours. For
            postal swaps, share tracking details inside the exchange conversation before
            confirming completion.
          </p>
        </section>
      </div>
    </div>
  );
}
