import { APP_NAME, TAGLINE } from "@/lib/labels";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { cookies } from "next/headers";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HIDE_PHONES_COOKIE, phonesHidden } from "@/features/privacy/phone-privacy";

const inter = Inter({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: APP_NAME,
  description: `${APP_NAME}: ${TAGLINE}`,
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const hidePhones = phonesHidden((await cookies()).get(HIDE_PHONES_COOKIE));
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`} data-phones={hidePhones ? "hidden" : undefined}>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
