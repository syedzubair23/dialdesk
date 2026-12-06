import { APP_NAME } from "@/lib/labels";
import Link from "next/link";
import { LogoMark } from "@/components/logo-mark";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export const metadata = { title: `Page not found · ${APP_NAME}` };

/** Any URL the app does not have. Sits outside the shell, so it works signed in or out. */
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <Empty>
        <EmptyHeader>
          <LogoMark size={40} className="mb-2" />
          <EmptyTitle role="heading" aria-level={1} className="text-xl font-semibold tracking-tight">Page not found</EmptyTitle>
          <EmptyDescription>This address isn&apos;t part of {APP_NAME}. Check the link, or start from your call queue.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent><Button asChild><Link href="/next">Go to Next lead</Link></Button></EmptyContent>
      </Empty>
    </main>
  );
}
