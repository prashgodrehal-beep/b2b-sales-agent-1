"use client";

import { useState } from "react";

interface BatchItem {
  item_id: string;
  company_name: string;
  company_website: string | null;
  status: "queued" | "researching" | "ready_to_qualify" | "qualifying" | "done" | "failed" | "skipped";
  account_id: string | null;
  qualification_id: string | null;
  error_message: string | null;
  opportunity_qualifications: { status: string; score: number } | null;
}

const STATUS_LABEL: Record<BatchItem["status"], string> = {
  queued: "Queued",
  researching: "Researching...",
  ready_to_qualify: "Queued for qualification",
  qualifying: "Qualifying...",
  done: "Done",
  failed: "Failed",
  skipped: "Skipped (low relevance)",
};

const MAX_COMPANIES = 20;

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function itemsToCSV(items: BatchItem[]): string {
  const header = ["Company", "Website", "Status", "Qualification Status", "Qualification Score", "Account ID", "Note"];
  const rows = items.map((item) => [
    item.company_name,
    item.company_website ?? "",
    item.status,
    item.opportunity_qualifications?.status ?? "",
    item.opportunity_qualifications?.score?.toString() ?? "",
    item.account_id ?? "",
    item.error_message ?? "",
  ]);
  return [header, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n");
}

function downloadCSV(items: BatchItem[]) {
  const csv = itemsToCSV(items);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  a.href = url;
  a.download = `batch-research-${timestamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseCompanyList(text: string): { company_name: string; company_website?: string }[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, website] = line.split("|").map((s) => s.trim());
      return { company_name: name, company_website: website || undefined };
    });
}

export default function BatchPage() {
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const [items, setItems] = useState<BatchItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const parsed = parseCompanyList(input);

  async function startBatch() {
    setError(null);
    if (parsed.length === 0) return;
    if (parsed.length > MAX_COMPANIES) {
      setError(`Batches are capped at ${MAX_COMPANIES} companies — you have ${parsed.length}.`);
      return;
    }

    setRunning(true);
    try {
      const createRes = await fetch("/api/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companies: parsed }),
      });
      const createData = await createRes.json();
      if (!createRes.ok) {
        setError(createData.error ?? "Failed to start batch.");
        setRunning(false);
        return;
      }

      const batchId = createData.batch_id;
      setItems(
        parsed.map((c, i) => ({
          item_id: `pending-${i}`,
          company_name: c.company_name,
          company_website: c.company_website ?? null,
          status: "queued",
          account_id: null,
          qualification_id: null,
          error_message: null,
          opportunity_qualifications: null,
        }))
      );

      // Drive processing by repeatedly calling process-next — each call does
      // exactly one agent call (research OR qualify) for one item. Loop until
      // the server reports nothing left to do.
      while (true) {
        const res = await fetch(`/api/batches/${batchId}/process-next`, { method: "POST" });
        const data = await res.json();
        if (data.done) break;

        // Refresh full item list from the server so statuses/scores stay in sync
        const statusRes = await fetch(`/api/batches/${batchId}`);
        const statusData = await statusRes.json();
        if (statusRes.ok) setItems(statusData.items);
      }
    } catch {
      setError("Something went wrong running the batch.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-6 py-12 flex flex-col items-center">
      <div className="max-w-3xl w-full">
        <p className="text-xs uppercase tracking-widest text-slate-500 mb-2">GrowthAspire AI Sales Workforce</p>
        <h1 className="text-xl font-semibold mb-6">Batch Research</h1>

        {items.length === 0 && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">
                Company list — one per line. Optionally add a website: <code>Company Name | https://example.com</code>
              </label>
              <textarea
                className="w-full rounded bg-slate-900 border border-slate-800 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-slate-600"
                rows={10}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={"Bharat Forge | https://www.bharatforge.com\nSignaltron Systems"}
              />
              <p className="text-xs text-slate-500 mt-1">
                {parsed.length} compan{parsed.length === 1 ? "y" : "ies"} (max {MAX_COMPANIES})
              </p>
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button
              onClick={startBatch}
              disabled={running || parsed.length === 0}
              className="rounded bg-slate-100 text-slate-900 px-4 py-2 text-sm font-medium hover:bg-white disabled:opacity-40"
            >
              {running ? "Starting..." : "START BATCH"}
            </button>
          </div>
        )}

        {items.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-slate-400">
                {running ? "Processing..." : "Batch complete."}{" "}
                {items.filter((i) => ["done", "skipped", "failed"].includes(i.status)).length}/{items.length} finished
              </p>
              <button
                onClick={() => downloadCSV(items)}
                className="rounded border border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-800"
              >
                Download CSV
              </button>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-widest text-slate-500 border-b border-slate-800">
                  <th className="py-2 pr-4">Company</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Qualification</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.item_id} className="border-b border-slate-900">
                    <td className="py-2 pr-4">{item.company_name}</td>
                    <td className="py-2 pr-4">
                      <span
                        className={
                          item.status === "failed"
                            ? "text-red-400"
                            : item.status === "done"
                            ? "text-emerald-400"
                            : item.status === "skipped"
                            ? "text-amber-400"
                            : "text-slate-400"
                        }
                      >
                        {STATUS_LABEL[item.status]}
                      </span>
                      {(item.status === "failed" || item.status === "skipped") && item.error_message && (
                        <p className="text-xs text-slate-600">{item.error_message}</p>
                      )}
                    </td>
                    <td className="py-2 pr-4 text-slate-400">
                      {item.opportunity_qualifications
                        ? `${item.opportunity_qualifications.status.replace(/_/g, " ")} (${item.opportunity_qualifications.score})`
                        : "—"}
                    </td>
                    <td className="py-2">
                      {item.account_id && (
                        <a href={`/?account_id=${item.account_id}`} className="text-slate-400 hover:text-slate-200 underline text-xs">
                          View →
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!running && (
              <button
                onClick={() => {
                  setItems([]);
                  setInput("");
                }}
                className="mt-6 text-sm text-slate-400 hover:text-slate-200 underline"
              >
                ← Start another batch
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
