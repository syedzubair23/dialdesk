import type { LucideIcon } from "lucide-react";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

type Props = { icon: LucideIcon; title: string; description: React.ReactNode; children?: React.ReactNode };

/** Full-page message for 404s and error boundaries: what happened, then the way back. */
export function PageMessage({ icon: Icon, title, description, children }: Props) {
  return (
    <Empty className="mx-auto max-w-4xl">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Icon /></EmptyMedia>
        <EmptyTitle role="heading" aria-level={1} className="text-xl font-semibold tracking-tight">{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {children && <EmptyContent className="flex-row flex-wrap justify-center">{children}</EmptyContent>}
    </Empty>
  );
}
