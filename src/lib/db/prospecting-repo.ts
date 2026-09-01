import { createServerSupabaseClient } from "./supabase";
import type { OpportunityQualificationComplete, ProspectingBriefComplete } from "../agents/shared/types";

export interface LatestQualification {
  qualification_id: string;
  qualification: OpportunityQualificationComplete;
  humanDecision: string | null;
}

// Fetches the MOST RECENT qualification run for an account (an account can
// be qualified more than once over time) — including the real human_decision
// from the database. This is the source of truth the eligibility gate in
// runProspectingAgent checks against; a client can never spoof this by
// passing a decision in the request body.
export async function getLatestQualificationByAccountId(accountId: string): Promise<LatestQualification | null> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("opportunity_qualifications")
    .select("qualification_id, payload, human_decision")
    .eq("account_id", accountId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load qualification for account ${accountId}: ${error.message}`);
  }
  if (!data) return null;

  return {
    qualification_id: data.qualification_id,
    qualification: data.payload as OpportunityQualificationComplete,
    humanDecision: data.human_decision,
  };
}

export interface SaveProspectingBriefParams {
  accountId: string;
  qualificationId: string;
  clientId: string;
  brief: ProspectingBriefComplete;
}

export async function saveProspectingBrief(
  params: SaveProspectingBriefParams
): Promise<ProspectingBriefComplete & { brief_id: string }> {
  const supabase = createServerSupabaseClient();

  const { data: inserted, error } = await supabase
    .from("prospecting_briefs")
    .insert({
      account_id: params.accountId,
      qualification_id: params.qualificationId,
      client_id: params.clientId,
      payload: params.brief,
      recommended_channel: params.brief.recommended_channel.channel,
      confidence: params.brief.confidence,
    })
    .select("brief_id")
    .single();

  if (error || !inserted) {
    throw new Error(`Failed to save prospecting brief: ${error?.message}`);
  }

  return { ...params.brief, brief_id: inserted.brief_id };
}
