import {
  Pagination as Pages, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious,
} from "@/components/ui/pagination";
import { leadsHref, type LeadFilters } from "../filters";

export function Pagination({ f, pageCount }: { f: LeadFilters; pageCount: number }) {
  if (pageCount === 1) return null;
  return (
    <Pages className="mx-0 w-auto">
      <PaginationContent>
        {f.page > 1 && <PaginationItem><PaginationPrevious href={leadsHref({ ...f, page: f.page - 1 })} /></PaginationItem>}
        <PaginationItem className="px-2 text-sm tabular-nums" aria-current="page">Page {f.page} of {pageCount}</PaginationItem>
        {f.page < pageCount && <PaginationItem><PaginationNext href={leadsHref({ ...f, page: f.page + 1 })} /></PaginationItem>}
      </PaginationContent>
    </Pages>
  );
}
