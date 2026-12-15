import { Suspense } from "react";
import type { Metadata } from "next";
import { DM_Serif_Display, Manrope } from "next/font/google";
import { Toaster } from "sonner";
import { getViewerContext } from "@/lib/queries";
import { MotionProvider } from "@/components/ui/reveal";
import { Navbar } from "@/components/layout/navbar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Footer } from "@/components/layout/footer";
import "./globals.css";

const dmSerif = DM_Serif_Display({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-dm-serif",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: {
    default: "HANDMEOVER — Good clothes deserve another story",
    template: "%s — HANDMEOVER",
  },
  description:
    "A peer-to-peer clothing barter community. Exchange clothes you no longer wear for pieces you will actually love.",
};

async function AppChrome({ children }: { children: React.ReactNode }) {
  const viewer = await getViewerContext();

  return (
    <>
      <Navbar
        profile={viewer.profile}
        isAuthenticated={Boolean(viewer.userId)}
        isAdmin={viewer.isAdmin}
        unreadNotifications={viewer.unreadNotifications}
        unreadMessages={viewer.unreadMessages}
      />
      <main className="flex-1">{children}</main>
      <Footer />
      <MobileNav
        isAuthenticated={Boolean(viewer.userId)}
        username={viewer.profile?.username}
      />
    </>
  );
}

function ChromeFallback({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="h-16 border-b border-[#E4DDD1] bg-[#FAF7F2]" />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${dmSerif.variable} ${manrope.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#FAF7F2] text-[#141210]">
        <MotionProvider>
          <Suspense fallback={<ChromeFallback>{children}</ChromeFallback>}>
            <AppChrome>{children}</AppChrome>
          </Suspense>
        </MotionProvider>
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#141210",
              color: "#FAF7F2",
              border: "1px solid #2C2723",
            },
          }}
        />
      </body>
    </html>
  );
}
