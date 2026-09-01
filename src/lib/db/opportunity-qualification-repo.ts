import { createServerSupabaseClient } from "./supabase";
import type { OpportunityQualificationComplete, RunLogEntry } from "../agents/shared/types";

export interface SaveQualificationParams {
  accountId: string;
  clientId: string;
  qualification: OpportunityQualificationComplete;
  logs: RunLogEntry[];
}

export async function saveQualificationRun(
  params: SaveQualificationParams
): Promise<OpportunityQualificationComplete & { qualification_id: string }> {
  const supabase = createServerSupabaseClient();

  const { data: inserted, error: insertError } = await supabase
    .from("opportunity_qualifications")
    .insert({
      account_id: params.accountId,
      client_id: params.clientId,
      payload: params.qualification,
      status: params.qualification.qualification.status,
      score: params.qualification.qualification.score,
      confidence: params.qualification.qualification.confidence,
      human_review_required: params.qualification.human_review.required,
    })
    .select("qualification_id")
    .single();

  if (insertError || !inserted) {
    throw new Error(`Failed to save opportunity qualification: ${insertError?.message}`);
  }

  if (params.logs.length > 0) {
    const { error: logError } = await supabase.from("agent_run_logs").insert(
      params.logs.map((entry) => ({
        client_id: params.clientId,
        account_id: params.accountId,
        agent: "opportunity_qualification",
        step: entry.step,
        detail: entry.detail as object,
      }))
    );
    if (logError) {
      console.error("Failed to save agent run logs (qualification itself was saved):", logError.message);
    }
  }

  return { ...params.qualification, qualification_id: inserted.qualification_id };
}

export type HumanDecision = "APPROVE" | "SEND_BACK_FOR_RESEARCH" | "NURTURE" | "REJECT";

// Records the human's call on a HUMAN_REVIEW-flagged qualification — this is
// the governance moment from spec Section 28. Doesn't trigger any downstream
// automation (Milestone 5+ territory); just records the decision.
export async function recordHumanDecision(qualificationId: string, decision: HumanDecision): Promise<void> {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("opportunity_qualifications")
    .update({ human_decision: decision })
    .eq("qualification_id", qualificationId);

  if (error) {
    throw new Error(`Failed to record human decision: ${error.message}`);
  }
}
