import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageMessage } from "@/components/page-message";

/** Shown inside the app shell when a page calls notFound(), e.g. a lead that is not yours or no longer exists. */
export default function AppNotFound() {
  return (
    <PageMessage icon={SearchX} title="Lead not found"
      description="It may belong to another caller now, or the link is wrong.">
      <Button asChild><Link href="/leads">Back to My leads</Link></Button>
      <Button asChild variant="outline" className="bg-card"><Link href="/next">Next lead</Link></Button>
    </PageMessage>
  );
}
