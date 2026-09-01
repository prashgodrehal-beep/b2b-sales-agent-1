import { NextRequest } from "next/server";
import { runQualificationAgent, QualificationAgentError } from "@/lib/agents/qualification/run";
import { getClientConfigByName } from "@/lib/db/client-config";
import { getAccountIntelligenceById } from "@/lib/db/account-intelligence-repo";
import { saveQualificationRun } from "@/lib/db/opportunity-qualification-repo";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const accountId = searchParams.get("account_id")?.trim();
  const clientName = searchParams.get("client_name")?.trim() || "LeadSoc";
  const leadSource = searchParams.get("lead_source")?.trim() || undefined;
  const enquiryNotes = searchParams.get("enquiry_notes")?.trim() || undefined;
  const estimatedDealValue = searchParams.get("estimated_deal_value")?.trim() || undefined;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      if (!accountId) {
        send("error", { message: "account_id is required." });
        controller.close();
        return;
      }

      try {
        const [client, accountIntelligence] = await Promise.all([
          getClientConfigByName(clientName),
          getAccountIntelligenceById(accountId),
        ]);

        if (!client) {
          send("error", { message: `No client config found for "${clientName}".` });
          controller.close();
          return;
        }
        if (!accountIntelligence) {
          send("error", { message: `No Account Intelligence found for account_id "${accountId}".` });
          controller.close();
          return;
        }

        const { qualification, logs } = await runQualificationAgent({
          account_intelligence: accountIntelligence.brief,
          client,
          lead_source: leadSource,
          enquiry_notes: enquiryNotes,
          estimated_deal_value: estimatedDealValue,
          onEvent: (entry) => send("log", entry),
        });

        const saved = await saveQualificationRun({
          accountId,
          clientId: client.client_id,
          qualification,
          logs,
        });

        send("complete", { qualification: saved });
      } catch (err) {
        if (err instanceof QualificationAgentError) {
          send("error", { message: err.message, logs: err.logs });
        } else {
          const message = err instanceof Error ? err.message : "Unexpected error while qualifying this opportunity.";
          console.error("Opportunity Qualification stream failed:", err);
          send("error", { message });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
