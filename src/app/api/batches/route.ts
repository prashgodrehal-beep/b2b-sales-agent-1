import { NextRequest, NextResponse } from "next/server";
import { getClientConfigByName } from "@/lib/db/client-config";
import { createBatch, MAX_BATCH_SIZE, type BatchItemInput } from "@/lib/db/batch-repo";

interface RequestBody {
  client_name?: string;
  companies: BatchItemInput[];
}

export async function POST(request: NextRequest) {
  let body: RequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!Array.isArray(body.companies) || body.companies.length === 0) {
    return NextResponse.json({ error: "companies must be a non-empty array." }, { status: 400 });
  }
  if (body.companies.length > MAX_BATCH_SIZE) {
    return NextResponse.json({ error: `Batches are capped at ${MAX_BATCH_SIZE} companies for now.` }, { status: 400 });
  }
  const cleaned = body.companies
    .map((c) => ({ company_name: c.company_name?.trim(), company_website: c.company_website?.trim() || undefined }))
    .filter((c) => c.company_name);
  if (cleaned.length === 0) {
    return NextResponse.json({ error: "No valid company names provided." }, { status: 400 });
  }

  const clientName = body.client_name?.trim() || "LeadSoc";

  try {
    const client = await getClientConfigByName(clientName);
    if (!client) {
      return NextResponse.json({ error: `No client config found for "${clientName}".` }, { status: 404 });
    }

    const { batch_id } = await createBatch(client.client_id, cleaned as { company_name: string; company_website?: string }[]);
    return NextResponse.json({ batch_id, item_count: cleaned.length });
  } catch (err) {
    console.error("Failed to create batch:", err);
    return NextResponse.json({ error: "Failed to create batch." }, { status: 500 });
  }
}
