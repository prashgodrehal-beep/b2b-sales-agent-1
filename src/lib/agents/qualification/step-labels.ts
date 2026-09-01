import type { RunLogEntry } from "../shared/types";
import type { DisplayStep } from "../account-intelligence/step-labels";

// Mirrors the spec's Section 27 demo checklist (Reading Account Intelligence,
// Loading ICP criteria, ...) using our own real log entries — these two first
// steps are genuine preparatory work our code does, not fabricated for show.
export function describeQualificationLogEntry(entry: RunLogEntry): DisplayStep | null {
  const d = entry.detail as Record<string, unknown>;

  switch (entry.step) {
    case "reading_account_intelligence":
      return { label: `Reading Account Intelligence for ${d.company_name as string}`, tone: "normal" };

    case "loading_icp":
      return { label: `Loading ${d.client_name as string}'s ICP and qualification policy`, tone: "normal" };

    case "tool_call:submit_qualification":
      return { label: "Calculating qualification score and recommendation", tone: "normal" };

    case "score_mismatch_warning":
      return { label: "Score components didn't sum cleanly — noted for review", tone: "warning" };

    case "model_truncated_max_tokens":
      return { label: "Model ran out of room mid-response", tone: "warning" };

    case "agent_complete":
      return { label: "Qualification complete", tone: "normal" };

    case "agent_failed":
      return { label: "Qualification did not complete", tone: "error" };

    default:
      return null; // model_call / model_response bookkeeping — not shown
  }
}
