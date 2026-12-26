"use client";

import { formatInteger } from "@/app/ui/format";
import { ChevronEndIcon, ChevronStartIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";

export function DashboardTablePagination({ count, currentPage, pageCount, itemLabel, onPageChange, currentPageClassName }: {
  count: number;
  currentPage: number;
  pageCount: number;
  itemLabel: string;
  onPageChange: (page: number) => void;
  currentPageClassName?: string;
}) {
  const firstVisible = pageCount <= 5 ? 1 : Math.max(1, Math.min(currentPage - 1, pageCount - 2));
  const visibleCount = pageCount <= 5 ? pageCount : 3;
  const pageNumbers = [...new Set([1, ...Array.from({ length: visibleCount }, (_, index) => firstVisible + index), pageCount])];

  return (
    <footer className="mt-4 flex flex-col items-center justify-between gap-3 md:flex-row">
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {formatInteger(String(count))} {itemLabel} <span aria-hidden>·</span> صفحه {formatInteger(String(currentPage))} از {formatInteger(String(pageCount))}
      </p>
      <Pagination className="mx-0 w-auto max-md:max-w-full max-md:justify-start max-md:overflow-x-auto">
        <PaginationContent className="gap-px max-md:min-w-max max-md:px-1 max-md:py-1 md:flex-wrap md:justify-center md:gap-1">
          <PageArrow label="صفحهٔ اول" direction="start" double disabled={currentPage === 1} onClick={() => onPageChange(1)} />
          <PageArrow label="صفحهٔ قبلی" direction="start" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)} />
          {pageNumbers.flatMap((number, index) => {
            const button = <PaginationItem key={number}>
              <Button type="button" size="icon-sm" variant={number === currentPage ? "outline" : "ghost"}
                className={cn("shadow-none max-md:w-auto max-md:min-w-7 max-md:px-0.5 md:size-10", number === currentPage && currentPageClassName)}
                aria-current={number === currentPage ? "page" : undefined} onClick={() => onPageChange(number)}>
                {formatInteger(String(number))}
              </Button>
            </PaginationItem>;
            return index > 0 && number - pageNumbers[index - 1] > 1
              ? [<PaginationItem key={`gap-${number}`}><PaginationEllipsis className="size-8 max-md:w-4" /></PaginationItem>, button] : [button];
          })}
          <PageArrow label="صفحهٔ بعدی" direction="end" disabled={currentPage === pageCount} onClick={() => onPageChange(currentPage + 1)} />
          <PageArrow label="صفحهٔ آخر" direction="end" double disabled={currentPage === pageCount} onClick={() => onPageChange(pageCount)} />
        </PaginationContent>
      </Pagination>
    </footer>
  );
}

function PageArrow({ label, direction, double, disabled, onClick }: {
  label: string; direction: "start" | "end"; double?: boolean; disabled: boolean; onClick: () => void;
}) {
  const Icon = direction === "start" ? ChevronStartIcon : ChevronEndIcon;
  return (
    <PaginationItem>
      <Button type="button" variant="ghost" size="icon-sm" className="gap-0 px-0 max-md:w-7 md:size-10" aria-label={label} disabled={disabled} onClick={onClick}>
        <Icon aria-hidden />{double && <Icon aria-hidden className="-ms-2" />}
      </Button>
    </PaginationItem>
  );
}
