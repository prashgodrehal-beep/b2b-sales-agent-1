import { NextRequest, NextResponse } from "next/server";
import { runProspectingAgent, ProspectingAgentError, ProspectingNotEligibleError } from "@/lib/agents/prospecting/run";
import { getClientConfigByName } from "@/lib/db/client-config";
import { getAccountIntelligenceById } from "@/lib/db/account-intelligence-repo";
import { getLatestQualificationByAccountId, saveProspectingBrief } from "@/lib/db/prospecting-repo";

export const maxDuration = 120;

interface RequestBody {
  account_id: string;
  client_name?: string;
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
  const accountId = body.account_id.trim();
  const clientName = body.client_name?.trim() || "LeadSoc";

  try {
    const [client, accountIntelligence, latestQualification] = await Promise.all([
      getClientConfigByName(clientName),
      getAccountIntelligenceById(accountId),
      getLatestQualificationByAccountId(accountId),
    ]);

    if (!client) return NextResponse.json({ error: `No client config found for "${clientName}".` }, { status: 404 });
    if (!accountIntelligence) return NextResponse.json({ error: `No Account Intelligence found for account_id "${accountId}".` }, { status: 404 });
    if (!latestQualification) return NextResponse.json({ error: `No qualification found for account_id "${accountId}".` }, { status: 404 });

    const { brief, logs } = await runProspectingAgent({
      account_intelligence: accountIntelligence.brief,
      qualification: latestQualification.qualification,
      humanDecision: latestQualification.humanDecision,
      client,
    });

    const saved = await saveProspectingBrief({
      accountId,
      qualificationId: latestQualification.qualification_id,
      clientId: client.client_id,
      brief,
    });

    return NextResponse.json({ brief: saved, logs });
  } catch (err) {
    if (err instanceof ProspectingNotEligibleError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    if (err instanceof ProspectingAgentError) {
      return NextResponse.json({ error: err.message, logs: err.logs }, { status: 502 });
    }
    console.error("Prospecting request failed:", err);
    return NextResponse.json({ error: "Something went wrong while preparing this prospecting brief." }, { status: 500 });
  }
}
