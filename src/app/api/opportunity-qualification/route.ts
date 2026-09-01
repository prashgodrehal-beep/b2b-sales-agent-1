import { NextRequest, NextResponse } from "next/server";
import { runQualificationAgent, QualificationAgentError } from "@/lib/agents/qualification/run";
import { getClientConfigByName } from "@/lib/db/client-config";
import { getAccountIntelligenceById } from "@/lib/db/account-intelligence-repo";
import { saveQualificationRun } from "@/lib/db/opportunity-qualification-repo";

export const maxDuration = 120;

interface RequestBody {
  account_id: string;
  client_name?: string;
  lead_source?: string;
  enquiry_notes?: string;
  estimated_deal_value?: string;
}

export async function POST(request: NextRequest) {
  let body: RequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.account_id?.trim()) {
    return NextResponse.json({ error: "account_id is required." }, { status: 400 });
  }

  const clientName = body.client_name?.trim() || "LeadSoc";

  try {
    const [client, accountIntelligence] = await Promise.all([
      getClientConfigByName(clientName),
      getAccountIntelligenceById(body.account_id.trim()),
    ]);

    if (!client) {
      return NextResponse.json({ error: `No client config found for "${clientName}".` }, { status: 404 });
    }
    if (!accountIntelligence) {
      return NextResponse.json({ error: `No Account Intelligence found for account_id "${body.account_id}".` }, { status: 404 });
    }

    const { qualification, logs } = await runQualificationAgent({
      account_intelligence: accountIntelligence.brief,
      client,
      lead_source: body.lead_source,
      enquiry_notes: body.enquiry_notes,
      estimated_deal_value: body.estimated_deal_value,
    });

    const saved = await saveQualificationRun({
      accountId: body.account_id.trim(),
      clientId: client.client_id,
      qualification,
      logs,
    });

    return NextResponse.json({ qualification: saved, logs });
  } catch (err) {
    if (err instanceof QualificationAgentError) {
      return NextResponse.json({ error: err.message, logs: err.logs }, { status: 502 });
    }
    console.error("Opportunity Qualification request failed:", err);
    return NextResponse.json({ error: "Something went wrong while qualifying this opportunity." }, { status: 500 });
  }
}
