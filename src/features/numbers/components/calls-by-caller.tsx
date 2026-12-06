import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Numbers } from "../queries";

export function CallsByCaller({ rows }: { rows: Numbers["callsToday"] }) {
  if (!rows.length) {
    return (
      <Card><CardHeader><CardTitle>No calls today</CardTitle><CardDescription>Counts reset at midnight in the team time zone.</CardDescription></CardHeader></Card>
    );
  }
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <Table>
        <TableHeader className="bg-muted">
          <TableRow><TableHead>Caller</TableHead><TableHead className="text-right">Calls today</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.userId}>
              <TableCell className="font-medium">{r.userName ?? "Removed account"}</TableCell>
              <TableCell className="text-right tabular-nums">{r.count}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
