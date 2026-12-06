import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Caller } from "../queries";
import { CallerActions } from "./caller-actions";

export function CallersTable({ callers, selfId }: { callers: Caller[]; selfId: string }) {
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <Table>
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead className="hidden sm:table-cell">Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Leads</TableHead>
            <TableHead>State</TableHead>
            <TableHead className="w-10"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {callers.map((c) => (
            <TableRow key={c.id}>
              <TableCell className="font-medium">{c.name}</TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">{c.email}</TableCell>
              <TableCell><Badge variant="outline">{c.role === "admin" ? "Admin" : "Caller"}</Badge></TableCell>
              <TableCell className="hidden text-right tabular-nums sm:table-cell">{c.leads}</TableCell>
              <TableCell className={!c.active ? "text-destructive" : c.invited ? "font-medium" : "text-muted-foreground"}
                title={c.active && c.invited ? "Hasn't set a password or signed in with Google yet" : undefined}>
                {!c.active ? "Deactivated" : c.invited ? "Invited" : "Active"}
              </TableCell>
              <TableCell><CallerActions caller={c} selfId={selfId} everyone={callers} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
