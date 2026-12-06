import { requireAdminPage } from "@/lib/guard";
import { localDate } from "@/lib/dates";
import { BalancesTable } from "@/features/money/components/balances-table";
import { HoldingsTable } from "@/features/money/components/holdings-table";
import { MoneyTiles } from "@/features/money/components/money-tiles";
import { RecentPayments } from "@/features/money/components/recent-payments";
import { collectedBetween, customerBalances, paymentsFor, workerHoldings } from "@/features/money/queries";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="flex flex-col gap-2"><h2 className="text-base font-semibold tracking-tight">{title}</h2>{children}</section>;
}

export default async function MoneyPage() {
  await requireAdminPage();
  const today = localDate(new Date());
  const monthStart = `${today.slice(0, 7)}-01`;
  const nextMonth = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 1)).toISOString().slice(0, 10);
  const [holdings, owing, collected, payments] = await Promise.all([
    workerHoldings(), customerBalances({ owingOnly: true }), collectedBetween(monthStart, nextMonth), paymentsFor({ limit: 50 }),
  ]);
  const monthLabel = new Date(`${monthStart}T00:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <h1 className="text-xl font-semibold tracking-tight">Money</h1>
      <MoneyTiles held={holdings.reduce((s, h) => s + Math.max(0, h.holding), 0)} owingCount={owing.length}
        owingTotal={owing.reduce((s, b) => s + b.balance, 0)} collected={collected} monthLabel={monthLabel} />
      <Section title="Held by workers"><HoldingsTable rows={holdings} today={today} /></Section>
      <Section title="Customers owing"><BalancesTable rows={owing} /></Section>
      <Section title="Recent payments"><RecentPayments payments={payments} /></Section>
    </div>
  );
}
