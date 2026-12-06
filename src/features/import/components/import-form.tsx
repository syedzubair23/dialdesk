"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type Result = {
  ready: number; skipped: number; errors: { line: number; message: string }[]; unknownColumns: string[];
  summary?: { inserted: number; updated: number; merged: number };
};
type State = { file: File; text: string; preview: Result } | null;

const MAX_BYTES = 4 * 1024 * 1024;
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

async function send(text: string, json: boolean, dryRun: boolean): Promise<Result> {
  const res = await fetch(`/api/import?format=${json ? "json" : "csv"}${dryRun ? "&dryRun=1" : ""}`, {
    method: "POST", body: text, headers: { "Content-Type": "text/plain" } });
  const body = await res.json().catch(() => ({ error: "Something went wrong. Try again." }));
  if (!res.ok) throw new Error(body.error ?? "Something went wrong. Try again.");
  return body as Result;
}

/** Pick a file → check it (dry run) → import. Nothing is written until the second step. */
export function ImportForm() {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Result["summary"] | null>(null);
  const isJson = (f: File) => f.name.toLowerCase().endsWith(".json");

  async function check(file: File | undefined) {
    setError(null); setDone(null); setState(null);
    if (!file) return;
    if (file.size > MAX_BYTES) { setError("The file is over 4 MB. Split it, or use npm run import."); return; }
    setBusy(true);
    try {
      const text = await file.text();
      setState({ file, text, preview: await send(text, isJson(file), true) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file couldn't be read.");
    } finally {
      setBusy(false);
    }
  }

  async function run() {
    if (!state) return;
    setBusy(true); setError(null);
    try {
      const { summary } = await send(state.text, isJson(state.file), false);
      setDone(summary ?? { inserted: 0, updated: 0, merged: 0 });
      setState(null);
      if (input.current) input.current.value = "";
      toast.success(summary ? `${plural(summary.inserted, "new lead")}, ${plural(summary.updated, "update")}` : "Nothing to import");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The import failed.");
    } finally {
      setBusy(false);
    }
  }

  const p = state?.preview;
  return (
    <Card>
      <CardHeader>
        <CardTitle>File</CardTitle>
        <CardDescription>CSV with a header row, or a JSON array of objects. Up to 4 MB here; bigger files go through <code>npm run import</code>.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="import-file">Leads file</Label>
          <Input id="import-file" ref={input} type="file" accept=".csv,.json,text/csv,application/json" disabled={busy}
            onChange={(e) => check(e.target.files?.[0])} />
        </div>
        {busy && <p className="text-sm text-muted-foreground" role="status">Working…</p>}
        {error && (
          <Alert variant="destructive"><AlertTitle>Not imported</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>
        )}
        {done && (
          <Alert>
            <AlertTitle>Imported</AlertTitle>
            <AlertDescription>
              {plural(done.inserted, "new lead")}, {plural(done.updated, "existing lead")} updated
              {done.merged ? `, ${plural(done.merged, "duplicate row")} merged` : ""}.{" "}
              <Link href="/leads?scope=all&region=any&status=new" className="font-medium underline underline-offset-4">See new leads</Link>
            </AlertDescription>
          </Alert>
        )}
        {p && (
          <div className="flex flex-col gap-3 text-sm" aria-live="polite">
            <p><span className="font-medium">{plural(p.ready, "row")} ready</span>
              {p.skipped > 0 && <span className="text-muted-foreground">, {plural(p.skipped, "row")} will be skipped</span>}.</p>
            {p.unknownColumns.length > 0 && (
              <p className="text-muted-foreground">Ignored columns: {p.unknownColumns.join(", ")}</p>
            )}
            {p.errors.length > 0 && (
              <ul className="max-h-48 overflow-auto rounded-md border p-2 text-muted-foreground">
                {p.errors.map((e) => <li key={`${e.line}-${e.message}`}>Line {e.line}: {e.message}</li>)}
                {p.skipped > p.errors.length && <li>…and {p.skipped - p.errors.length} more</li>}
              </ul>
            )}
          </div>
        )}
      </CardContent>
      {p && p.ready > 0 && (
        <CardFooter className="gap-2">
          <Button onClick={run} disabled={busy}><FileUp aria-hidden /> Import {plural(p.ready, "row")}</Button>
          <Button variant="ghost" disabled={busy} onClick={() => { setState(null); if (input.current) input.current.value = ""; }}>Cancel</Button>
        </CardFooter>
      )}
    </Card>
  );
}
