"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, Compass, MessageSquare, Shirt, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileNavProps {
  isAuthenticated: boolean;
  username?: string | null;
}

export function MobileNav({ isAuthenticated }: MobileNavProps) {
  const pathname = usePathname();
  if (!isAuthenticated) return null;

  const items = [
    {
      href: "/dashboard",
      label: "Home",
      icon: User,
      active: pathname.startsWith("/dashboard"),
    },
    { href: "/explore", label: "Explore", icon: Compass, active: pathname.startsWith("/explore") },
    { href: "/closet", label: "Closet", icon: Shirt, active: pathname.startsWith("/closet") },
    {
      href: "/exchanges",
      label: "Swaps",
      icon: ArrowLeftRight,
      active: pathname.startsWith("/exchanges"),
    },
    {
      href: "/messages",
      label: "Chat",
      icon: MessageSquare,
      active: pathname.startsWith("/messages"),
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-[#E4DDD1] bg-[#FAF7F2]/95 backdrop-blur-sm md:hidden"
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                item.active ? "text-[#D9381E]" : "text-[#4E4942]"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
