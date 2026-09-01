import { createServerSupabaseClient } from "./supabase";

export interface BatchItemInput {
  company_name: string;
  company_website?: string;
}

export const MAX_BATCH_SIZE = 20;

export async function createBatch(clientId: string, items: BatchItemInput[]): Promise<{ batch_id: string }> {
  const supabase = createServerSupabaseClient();

  const { data: batch, error: batchError } = await supabase
    .from("research_batches")
    .insert({ client_id: clientId, total_items: items.length })
    .select("batch_id")
    .single();

  if (batchError || !batch) {
    throw new Error(`Failed to create batch: ${batchError?.message}`);
  }

  const { error: itemsError } = await supabase.from("batch_items").insert(
    items.map((item) => ({
      batch_id: batch.batch_id,
      client_id: clientId,
      company_name: item.company_name,
      company_website: item.company_website ?? null,
      status: "queued",
    }))
  );

  if (itemsError) {
    throw new Error(`Failed to create batch items: ${itemsError.message}`);
  }

  return { batch_id: batch.batch_id };
}

export interface BatchItemRow {
  item_id: string;
  batch_id: string;
  company_name: string;
  company_website: string | null;
  status: "queued" | "researching" | "ready_to_qualify" | "qualifying" | "done" | "failed" | "skipped";
  account_id: string | null;
  qualification_id: string | null;
  error_message: string | null;
  opportunity_qualifications: { status: string; score: number } | null;
}

const ITEM_COLUMNS =
  "item_id, batch_id, company_name, company_website, status, account_id, qualification_id, error_message, opportunity_qualifications(status, score)";

export async function getBatchItems(batchId: string): Promise<BatchItemRow[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("batch_items")
    .select(ITEM_COLUMNS)
    .eq("batch_id", batchId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(`Failed to load batch items: ${error.message}`);
  return data as unknown as BatchItemRow[];
}

// Claims the oldest item in `fromStatus` and atomically advances it to
// `toStatus` — the conditional `.eq(fromStatus)` on the update guards against
// two concurrent process-next calls claiming the same item. Generic over the
// two lifecycle transitions (queued->researching, ready_to_qualify->qualifying)
// so each process-next call does exactly one agent call, keeping every
// request's duration within the budget we've already confirmed works.
async function claimNextItemWithStatus(
  batchId: string,
  fromStatus: BatchItemRow["status"],
  toStatus: BatchItemRow["status"]
): Promise<BatchItemRow | null> {
  const supabase = createServerSupabaseClient();

  const { data: candidate, error: findError } = await supabase
    .from("batch_items")
    .select(ITEM_COLUMNS)
    .eq("batch_id", batchId)
    .eq("status", fromStatus)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (findError) throw new Error(`Failed to find next ${fromStatus} item: ${findError.message}`);
  if (!candidate) return null;

  const { data: claimed, error: claimError } = await supabase
    .from("batch_items")
    .update({ status: toStatus, updated_at: new Date().toISOString() })
    .eq("item_id", candidate.item_id)
    .eq("status", fromStatus)
    .select(ITEM_COLUMNS)
    .maybeSingle();

  if (claimError) throw new Error(`Failed to claim item: ${claimError.message}`);
  return claimed as BatchItemRow | null; // null means another call claimed it first
}

export function claimNextForResearch(batchId: string) {
  return claimNextItemWithStatus(batchId, "queued", "researching");
}

export function claimNextForQualification(batchId: string) {
  return claimNextItemWithStatus(batchId, "ready_to_qualify", "qualifying");
}

export async function updateBatchItem(
  itemId: string,
  fields: Partial<Pick<BatchItemRow, "status" | "account_id" | "qualification_id" | "error_message">>
): Promise<void> {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("batch_items")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("item_id", itemId);

  if (error) throw new Error(`Failed to update batch item ${itemId}: ${error.message}`);
}
