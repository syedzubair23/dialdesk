import config from "@config";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { COLUMN_ALIASES, type ImportRow } from "../parse";

const MEANING: Record<keyof ImportRow, string> = {
  reference: "Your own id for the lead. The best match key.",
  name: "Person or business name.",
  phones: "One or more numbers. Separate several with ; or | in one cell, or use several phone columns.",
  address: "Mailing address.",
  location: "Where the work happens (site, city, area).",
  region: `${config.region.label}: one of ${config.region.options.join(", ")}. Other values are kept but only show under "Any".`,
  size: `${config.size.label}${config.size.unit ? ` in ${config.size.unit}` : ""}. A number; bigger ranks higher in the queue.`,
  firstSeen: "YYYY-MM-DD.",
  lastSeen: "YYYY-MM-DD.",
  score: "Queue priority; higher is called first. Leave out to rank by size.",
  link: "An http(s) link shown on the lead (a profile, a listing).",
};

/** The accepted columns and their header aliases, so people can shape their file without reading code. */
export function ImportColumns() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Columns</CardTitle>
        <CardDescription>
          Every column is optional, but each row needs a name, a phone or a reference. Header case and spaces don&apos;t matter;
          other columns are ignored. <a href="/sample-leads.csv" download className="font-medium text-foreground underline underline-offset-4">Download a sample CSV</a>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow><TableHead>Column</TableHead><TableHead>Also accepted</TableHead><TableHead>What it is</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {(Object.keys(COLUMN_ALIASES) as (keyof ImportRow)[]).map((field) => (
              <TableRow key={field}>
                <TableCell className="font-medium">{COLUMN_ALIASES[field][0]}</TableCell>
                <TableCell className="text-muted-foreground">{COLUMN_ALIASES[field].slice(1).join(", ")}</TableCell>
                <TableCell className="whitespace-normal">{MEANING[field]}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
