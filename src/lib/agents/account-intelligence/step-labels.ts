import type { RunLogEntry } from "../shared/types";

export interface DisplayStep {
  label: string;
  tone: "normal" | "warning" | "error";
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// Converts a raw audit-log entry into what the activity trace UI shows.
// Returns null for internal bookkeeping entries (raw model call/response
// events) that aren't meaningful to a salesperson watching the trace.
export function describeLogEntry(entry: RunLogEntry): DisplayStep | null {
  const d = entry.detail as Record<string, unknown>;

  switch (entry.step) {
    case "agent_start":
      return { label: `Understanding research objective for ${d.company_name as string}`, tone: "normal" };

    case "tool_call:web_search":
      return { label: `Searching: "${d.query as string}"`, tone: "normal" };

    case "tool_result:web_search":
      if (d.error) {
        return { label: `Search returned an error (${d.error as string})`, tone: "warning" };
      }
      return { label: `Found ${d.result_count as number} result(s)`, tone: "normal" };

    case "tool_call:read_webpage":
      return { label: `Reading ${hostname(d.url as string)}`, tone: "normal" };

    case "tool_result:read_webpage":
      if (d.ok === false || d.error) {
        return { label: `Could not read ${hostname((d.url as string) ?? "")}`, tone: "warning" };
      }
      return { label: `Read ${d.chars as number} characters from ${hostname(d.url as string)}`, tone: "normal" };

    case "tool_call:submit_brief":
      return { label: "Compiling the Account Intelligence Brief", tone: "normal" };

    case "score_mismatch_warning":
      return { label: "Score components didn't sum cleanly — noted for review", tone: "warning" };

    case "model_truncated_max_tokens":
      return { label: "Model ran out of room mid-response", tone: "warning" };

    case "agent_complete":
      return { label: "Research complete", tone: "normal" };

    case "agent_failed":
      return { label: "Research did not complete", tone: "error" };

    default:
      return null; // model_call / model_response / unknown-tool bookkeeping — not shown
  }
}
