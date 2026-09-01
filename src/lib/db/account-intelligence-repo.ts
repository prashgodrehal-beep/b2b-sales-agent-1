import { createServerSupabaseClient } from "./supabase";
import type { AccountIntelligenceComplete, RunLogEntry } from "../agents/shared/types";

export interface SaveAccountIntelligenceParams {
  clientId: string;
  companyWebsite?: string;
  brief: AccountIntelligenceComplete; // account_id will be overwritten with the DB-assigned one
  logs: RunLogEntry[];
}

// Inserts the brief and its full audit trail, and returns the brief with its
// real account_id filled in (the agent itself doesn't assign this — the
// database does, since account_intelligence rows are append-only history).
export async function saveAccountIntelligenceRun(
  params: SaveAccountIntelligenceParams
): Promise<AccountIntelligenceComplete> {
  const supabase = createServerSupabaseClient();

  const { data: inserted, error: insertError } = await supabase
    .from("account_intelligence")
    .insert({
      client_id: params.clientId,
      company_name: params.brief.company_name,
      company_website: params.companyWebsite,
      payload: params.brief,
      research_relevance_score: params.brief.research_relevance.score,
      research_confidence_band: params.brief.research_confidence.band,
    })
    .select("account_id")
    .single();

  if (insertError || !inserted) {
    throw new Error(`Failed to save account intelligence: ${insertError?.message}`);
  }

  const accountId: string = inserted.account_id;
  const finalBrief: AccountIntelligenceComplete = { ...params.brief, account_id: accountId };

  // Best-effort logging — a logging failure shouldn't fail the whole request,
  // since the brief itself already saved successfully.
  if (params.logs.length > 0) {
    const { error: logError } = await supabase.from("agent_run_logs").insert(
      params.logs.map((entry) => ({
        client_id: params.clientId,
        account_id: accountId,
        agent: "account_intelligence",
        step: entry.step,
        detail: entry.detail as object,
      }))
    );
    if (logError) {
      console.error("Failed to save agent run logs (brief itself was saved):", logError.message);
    }
  }

  return finalBrief;
}

// Fetches a previously saved brief by its account_id — used when the
// Qualification Agent needs the Account Intelligence it should consume,
// without the frontend re-sending the whole JSON object across the wire.
export async function getAccountIntelligenceById(
  accountId: string
): Promise<{ brief: AccountIntelligenceComplete; clientId: string } | null> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("account_intelligence")
    .select("payload, client_id")
    .eq("account_id", accountId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load account intelligence ${accountId}: ${error.message}`);
  }
  if (!data) return null;

  const brief: AccountIntelligenceComplete = { ...(data.payload as AccountIntelligenceComplete), account_id: accountId };
  return { brief, clientId: data.client_id };
}
