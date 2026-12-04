import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-[#E4DDD1] bg-[#F2EDE4]/60 pb-20 md:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2 space-y-3">
            <Link href="/" className="font-editorial text-2xl text-[#141210]">
              HANDMEOVER
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-[#4E4942]">
              Good clothes deserve another story. A peer-to-peer clothing exchange
              community built around garment longevity, personal style, and fair barter
              — with zero money changing hands.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#787168]">
              Platform
            </h3>
            <ul className="space-y-2 text-sm text-[#4E4942]">
              <li>
                <Link href="/explore" className="hover:text-[#141210]">
                  Explore the Closet
                </Link>
              </li>
              <li>
                <Link href="/closet" className="hover:text-[#141210]">
                  My Closet
                </Link>
              </li>
              <li>
                <Link href="/exchanges" className="hover:text-[#141210]">
                  My Exchanges
                </Link>
              </li>
              <li>
                <Link href="/wishlist" className="hover:text-[#141210]">
                  Saved Wishlist
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#787168]">
              Trust & Policies
            </h3>
            <ul className="space-y-2 text-sm text-[#4E4942]">
              <li>
                <Link href="/guidelines" className="hover:text-[#141210]">
                  Exchange Guidelines
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#141210]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#141210]">
                  Terms of Community
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[#E4DDD1] pt-6 text-xs text-[#787168] sm:flex-row sm:items-center">
          <p>© 2026 HANDMEOVER. Circular wardrobe barter.</p>
          <p>No checkout. No commission. Just garments finding their next chapter.</p>
        </div>
      </div>
    </footer>
  );
}
