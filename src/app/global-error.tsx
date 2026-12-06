"use client";

import { APP_NAME } from "@/lib/labels";
import { Inter } from "next/font/google";
import "./globals.css";
import { LogoMark } from "@/components/logo-mark";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

const inter = Inter({ variable: "--font-sans", subsets: ["latin"] });

/** Last resort when the root layout itself fails; replaces the whole document. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <title>{`Something went wrong · ${APP_NAME}`}</title>
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <Empty>
            <EmptyHeader>
              <LogoMark size={40} className="mb-2" />
              <EmptyTitle role="heading" aria-level={1} className="text-xl font-semibold tracking-tight">{APP_NAME} didn&apos;t load</EmptyTitle>
              <EmptyDescription>Usually a connection hiccup. Try again; your logged calls are saved.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent><Button onClick={() => retry()}>Try again</Button></EmptyContent>
          </Empty>
        </main>
      </body>
    </html>
  );
}
