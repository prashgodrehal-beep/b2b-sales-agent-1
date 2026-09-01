import { NextRequest, NextResponse } from "next/server";
import { runAccountIntelligenceAgent, AccountIntelligenceAgentError } from "@/lib/agents/account-intelligence/run";
import { getClientConfigByName } from "@/lib/db/client-config";
import { saveAccountIntelligenceRun } from "@/lib/db/account-intelligence-repo";

export const maxDuration = 120; // research can involve several model calls + tool round-trips

interface RequestBody {
  company_name: string;
  company_website?: string;
  client_name?: string; // defaults to LeadSoc — real client selection comes with Milestone 6 auth
}

export async function POST(request: NextRequest) {
  let body: RequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.company_name?.trim()) {
    return NextResponse.json({ error: "company_name is required." }, { status: 400 });
  }

  const clientName = body.client_name?.trim() || "LeadSoc";

  try {
    const client = await getClientConfigByName(clientName);
    if (!client) {
      return NextResponse.json(
        { error: `No client config found for "${clientName}". Has the seed script been run?` },
        { status: 404 }
      );
    }

    const { brief, logs } = await runAccountIntelligenceAgent({
      company_name: body.company_name.trim(),
      company_website: body.company_website?.trim(),
      client,
    });

    const savedBrief = await saveAccountIntelligenceRun({
      clientId: client.client_id,
      companyWebsite: body.company_website?.trim(),
      brief,
      logs,
    });

    return NextResponse.json({ brief: savedBrief, logs });
  } catch (err) {
    if (err instanceof AccountIntelligenceAgentError) {
      // Research didn't complete — return what we have (the partial log) so the
      // UI can show the user what was tried, rather than a bare error.
      return NextResponse.json({ error: err.message, logs: err.logs }, { status: 502 });
    }
    console.error("Account Intelligence Agent request failed:", err);
    return NextResponse.json({ error: "Something went wrong while researching this account." }, { status: 500 });
  }
}
