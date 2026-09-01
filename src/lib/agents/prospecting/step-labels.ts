import type { RunLogEntry } from "../shared/types";
import type { DisplayStep } from "../account-intelligence/step-labels";

export function describeProspectingLogEntry(entry: RunLogEntry): DisplayStep | null {
  const d = entry.detail as Record<string, unknown>;

  switch (entry.step) {
    case "checking_eligibility":
      return { label: `Confirming human approval (${d.human_decision as string})`, tone: "normal" };

    case "reading_approved_research":
      return { label: `Reading approved research for ${d.company_name as string}`, tone: "normal" };

    case "tool_call:submit_brief":
      return { label: "Synthesizing the strongest prospecting angle", tone: "normal" };

    case "model_truncated_max_tokens":
      return { label: "Model ran out of room mid-response", tone: "warning" };

    case "agent_complete":
      return { label: "Prospecting brief complete", tone: "normal" };

    case "agent_failed":
      return { label: "Prospecting brief did not complete", tone: "error" };

    default:
      return null;
  }
}
