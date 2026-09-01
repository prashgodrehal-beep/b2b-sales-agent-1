import { NextRequest, NextResponse } from "next/server";
import { getClientConfigByName } from "@/lib/db/client-config";
import { getAccountIntelligenceById } from "@/lib/db/account-intelligence-repo";
import { saveAccountIntelligenceRun } from "@/lib/db/account-intelligence-repo";
import { saveQualificationRun } from "@/lib/db/opportunity-qualification-repo";
import { claimNextForResearch, claimNextForQualification, updateBatchItem } from "@/lib/db/batch-repo";
import { runAccountIntelligenceAgent, AccountIntelligenceAgentError } from "@/lib/agents/account-intelligence/run";
import { runQualificationAgent, QualificationAgentError } from "@/lib/agents/qualification/run";

export const maxDuration = 120; // one agent call per invocation — same budget already proven to work

export async function POST(request: NextRequest, { params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = await params;
  const clientName = request.nextUrl.searchParams.get("client_name")?.trim() || "LeadSoc";

  try {
    const client = await getClientConfigByName(clientName);
    if (!client) {
      return NextResponse.json({ error: `No client config found for "${clientName}".` }, { status: 404 });
    }

    // Step 1: is there a queued item that needs research?
    const researchItem = await claimNextForResearch(batchId);
    if (researchItem) {
      try {
        const { brief } = await runAccountIntelligenceAgent({
          company_name: researchItem.company_name,
          company_website: researchItem.company_website ?? undefined,
          client,
        });
        const saved = await saveAccountIntelligenceRun({
          clientId: client.client_id,
          companyWebsite: researchItem.company_website ?? undefined,
          brief,
          logs: [], // batch mode doesn't need per-step audit logs the way the live UI trace does
        });

        const relevanceFloor = client.qualification_thresholds.minimum_research_relevance_to_qualify ?? 0;
        if (brief.research_relevance.score < relevanceFloor) {
          await updateBatchItem(researchItem.item_id, {
            status: "skipped",
            account_id: saved.account_id,
            error_message: `Skipped qualification — research relevance ${brief.research_relevance.score} is below ${client.client_name}'s configured floor of ${relevanceFloor}.`,
          });
          return NextResponse.json({
            item_id: researchItem.item_id,
            company_name: researchItem.company_name,
            status: "skipped",
          });
        }

        await updateBatchItem(researchItem.item_id, { status: "ready_to_qualify", account_id: saved.account_id });
        return NextResponse.json({ item_id: researchItem.item_id, company_name: researchItem.company_name, status: "ready_to_qualify" });
      } catch (err) {
        const message =
          err instanceof AccountIntelligenceAgentError ? err.message : err instanceof Error ? err.message : "Research failed.";
        await updateBatchItem(researchItem.item_id, { status: "failed", error_message: message });
        return NextResponse.json({ item_id: researchItem.item_id, company_name: researchItem.company_name, status: "failed", error: message });
      }
    }

    // Step 2: is there an item whose research is done and needs qualification?
    const qualifyItem = await claimNextForQualification(batchId);
    if (qualifyItem) {
      try {
        if (!qualifyItem.account_id) throw new Error("Item is ready_to_qualify but has no account_id — data inconsistency.");
        const accountIntelligence = await getAccountIntelligenceById(qualifyItem.account_id);
        if (!accountIntelligence) throw new Error(`Account Intelligence not found for account_id ${qualifyItem.account_id}.`);

        const { qualification } = await runQualificationAgent({
          account_intelligence: accountIntelligence.brief,
          client,
        });
        const saved = await saveQualificationRun({
          accountId: qualifyItem.account_id,
          clientId: client.client_id,
          qualification,
          logs: [],
        });
        await updateBatchItem(qualifyItem.item_id, { status: "done", qualification_id: saved.qualification_id });
        return NextResponse.json({
          item_id: qualifyItem.item_id,
          company_name: qualifyItem.company_name,
          status: "done",
          qualification_status: saved.qualification.status,
          qualification_score: saved.qualification.score,
        });
      } catch (err) {
        const message =
          err instanceof QualificationAgentError ? err.message : err instanceof Error ? err.message : "Qualification failed.";
        await updateBatchItem(qualifyItem.item_id, { status: "failed", error_message: message });
        return NextResponse.json({ item_id: qualifyItem.item_id, company_name: qualifyItem.company_name, status: "failed", error: message });
      }
    }

    // Nothing left to do
    return NextResponse.json({ done: true });
  } catch (err) {
    console.error("process-next failed:", err);
    return NextResponse.json({ error: "Something went wrong processing the next batch item." }, { status: 500 });
  }
}
