const ITEMS = [
  "BARTER ONLY",
  "SIZE & STYLE MATCHED",
  "ATOMIC RESERVATION",
  "DUAL CONFIRMATION",
  "VERIFIED REVIEWS",
  "ZERO FEES OR CHECKOUT",
];

export function KineticMarquee() {
  return (
    <div
      className="overflow-hidden border-b border-[#141210] bg-[#141210] py-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FAF7F2]"
      aria-label="Platform highlights"
    >
      <div className="animate-marquee items-center">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center gap-8 pr-8" aria-hidden={dup === 1}>
            {ITEMS.map((label, idx) => (
              <span key={`${dup}-${label}`} className="inline-flex items-center gap-8">
                <span className={idx % 2 === 1 ? "text-[#F5C7B8]" : "text-[#FAF7F2]"}>
                  {label}
                </span>
                <span className="text-[#D9381E]">/</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
