"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  Bell,
  Heart,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  ShieldCheck,
  Shirt,
  User,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { EDITORIAL_EASE } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { Profile } from "@/types/database";

interface NavbarProps {
  profile: Profile | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  unreadNotifications: number;
  unreadMessages: number;
}

export function Navbar({
  profile,
  isAuthenticated,
  isAdmin,
  unreadNotifications,
  unreadMessages,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    if (getSupabaseConfig().isConfigured) {
      const supabase = createClient();
      await supabase.auth.signOut().catch(() => null);
    }
    toast.success("Signed out");
    setMobileMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  const navLinks = [
    ...(isAuthenticated
      ? [
          {
            href: "/dashboard",
            label: "Dashboard",
            active: pathname.startsWith("/dashboard"),
          },
        ]
      : []),
    { href: "/explore", label: "Explore", active: pathname.startsWith("/explore") },
    ...(isAuthenticated
      ? [
          { href: "/closet", label: "My Closet", active: pathname.startsWith("/closet") },
          { href: "/exchanges", label: "Exchanges", active: pathname.startsWith("/exchanges") },
          { href: "/wishlist", label: "Wishlist", active: pathname.startsWith("/wishlist") },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4DDD1] bg-[#FAF7F2]/90 backdrop-blur-md">
      <div className="border-b border-[#2C2723] bg-[#141210] px-4 py-1.5 text-center text-[10px] font-semibold uppercase tracking-[0.22em] text-[#FAF7F2]">
        Direct Garment Barter · Zero Money · Size &amp; Style Matched
      </div>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-baseline gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E]"
          >
            <span className="font-editorial text-2xl tracking-tight text-[#141210]">
              HANDMEOVER
            </span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D9381E] sm:inline">
              Barter Atelier
            </span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "group relative py-1 text-sm font-medium transition-colors",
                  link.active ? "text-[#141210]" : "text-[#4E4942] hover:text-[#141210]"
                )}
              >
                {link.label}
                <span
                  className={cn(
                    "absolute bottom-0 left-0 h-[2px] bg-[#D9381E] transition-all duration-300",
                    link.active ? "w-full" : "w-0 group-hover:w-full"
                  )}
                />
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {isAuthenticated ? (
            <>
              <Button
                asChild
                variant="accent"
                size="sm"
                className="hidden rounded-full sm:inline-flex"
              >
                <Link href="/closet/new">
                  <Plus className="h-3.5 w-3.5" />
                  List a piece
                </Link>
              </Button>

              <Link
                href="/messages"
                aria-label="Messages"
                className={cn(
                  "relative inline-flex h-10 w-10 items-center justify-center rounded-md text-[#4E4942] transition-colors hover:bg-[#F2EDE4] hover:text-[#141210]",
                  pathname.startsWith("/messages") && "bg-[#F2EDE4] text-[#141210]"
                )}
              >
                <MessageSquare className="h-4 w-4" />
                {unreadMessages > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D9381E] px-1 text-[10px] font-bold text-white">
                    {unreadMessages > 9 ? "9+" : unreadMessages}
                  </span>
                )}
              </Link>

              <Link
                href="/notifications"
                aria-label="Notifications"
                className={cn(
                  "relative inline-flex h-10 w-10 items-center justify-center rounded-md text-[#4E4942] transition-colors hover:bg-[#F2EDE4] hover:text-[#141210]",
                  pathname.startsWith("/notifications") && "bg-[#F2EDE4] text-[#141210]"
                )}
              >
                <Bell className="h-4 w-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D9381E] px-1 text-[10px] font-bold text-white">
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </span>
                )}
              </Link>

              {isAdmin && (
                <Link
                  href="/admin"
                  aria-label="Moderation Admin"
                  className={cn(
                    "hidden h-10 items-center gap-1.5 rounded-md bg-[#FCEBDF] px-2.5 text-xs font-semibold text-[#B82C15] hover:bg-[#f7dac5] sm:inline-flex",
                    pathname.startsWith("/admin") && "ring-1 ring-[#D9381E]"
                  )}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin
                </Link>
              )}

              <Link
                href={profile?.username ? `/u/${profile.username}` : "/settings"}
                className="hidden items-center gap-2 rounded-full border border-[#E4DDD1] bg-white px-3 py-1.5 text-xs font-medium text-[#141210] transition-colors hover:border-[#141210] sm:inline-flex"
              >
                <User className="h-3.5 w-3.5 text-[#787168]" />
                <span className="max-w-[110px] truncate">
                  {profile?.display_name ?? "Complete setup"}
                </span>
              </Link>

              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="hidden h-10 w-10 cursor-pointer items-center justify-center rounded-md text-[#4E4942] hover:bg-[#F2EDE4] hover:text-[#141210] md:inline-flex"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button asChild variant="ghost" size="sm" className="rounded-full">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild variant="primary" size="sm" className="rounded-full">
                <Link href="/signup">Join HANDMEOVER</Link>
              </Button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md text-[#141210] hover:bg-[#F2EDE4] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Smooth animated slide-over mobile drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 top-[94px] z-40 bg-[#141210]/30 backdrop-blur-xs md:hidden"
            />
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
              className="relative z-50 border-t border-[#E4DDD1] bg-[#FAF7F2] px-4 py-4 shadow-lg md:hidden"
            >
              <div className="flex flex-col space-y-2">
                <Link
                  href="/explore"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium hover:bg-[#F2EDE4]"
                >
                  Explore the Closet
                </Link>
                {isAuthenticated ? (
                  <>
                    <Link
                      href="/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium hover:bg-[#F2EDE4]"
                    >
                      <User className="h-4 w-4" /> Dashboard
                    </Link>
                    <Link
                      href="/closet"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium hover:bg-[#F2EDE4]"
                    >
                      <Shirt className="h-4 w-4" /> My Closet
                    </Link>
                    <Link
                      href="/closet/new"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-[#D9381E] hover:bg-[#F2EDE4]"
                    >
                      <Plus className="h-4 w-4" /> List a piece
                    </Link>
                    <Link
                      href="/exchanges"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium hover:bg-[#F2EDE4]"
                    >
                      <ArrowLeftRight className="h-4 w-4" /> Exchanges
                    </Link>
                    <Link
                      href="/wishlist"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium hover:bg-[#F2EDE4]"
                    >
                      <Heart className="h-4 w-4" /> Wishlist
                    </Link>
                    <Link
                      href="/settings"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium hover:bg-[#F2EDE4]"
                    >
                      <User className="h-4 w-4" /> Profile &amp; Sizes
                    </Link>
                    {isAdmin && (
                      <Link
                        href="/admin"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-[#B82C15] hover:bg-[#F2EDE4]"
                      >
                        <ShieldCheck className="h-4 w-4" /> Admin Moderation
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium text-[#9E1C1C] hover:bg-[#F2EDE4]"
                    >
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col gap-2 pt-2">
                    <Button asChild variant="outline">
                      <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                        Log in
                      </Link>
                    </Button>
                    <Button asChild variant="primary">
                      <Link href="/signup" onClick={() => setMobileMenuOpen(false)}>
                        Join HANDMEOVER
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
