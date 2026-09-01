import { createServerSupabaseClient } from "./supabase";
import type { ClientConfig } from "../agents/shared/types";

// Maps the client_configs table row (flat columns + jsonb) to the ClientConfig
// shape the agents expect. Kept in one place so a schema change only needs
// updating here, not in every caller.
export async function getClientConfigByName(clientName: string): Promise<ClientConfig | null> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("client_configs")
    .select("*")
    .eq("client_name", clientName)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load client config for "${clientName}": ${error.message}`);
  }
  if (!data) return null;

  return {
    client_id: data.client_id,
    client_name: data.client_name,
    what_we_sell: data.what_we_sell,
    icp: data.icp,
    qualification_thresholds: data.qualification_thresholds,
    strategic_account_exceptions: data.strategic_account_exceptions ?? [],
    branding: data.branding ?? { logo_url: "", primary_color: "" },
  };
}
