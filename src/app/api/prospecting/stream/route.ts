import { NextRequest } from "next/server";
import { runProspectingAgent, ProspectingAgentError, ProspectingNotEligibleError } from "@/lib/agents/prospecting/run";
import { getClientConfigByName } from "@/lib/db/client-config";
import { getAccountIntelligenceById } from "@/lib/db/account-intelligence-repo";
import { getLatestQualificationByAccountId, saveProspectingBrief } from "@/lib/db/prospecting-repo";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const accountId = searchParams.get("account_id")?.trim();
  const clientName = searchParams.get("client_name")?.trim() || "LeadSoc";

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
        const [client, accountIntelligence, latestQualification] = await Promise.all([
          getClientConfigByName(clientName),
          getAccountIntelligenceById(accountId),
          getLatestQualificationByAccountId(accountId),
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
        if (!latestQualification) {
          send("error", { message: `No qualification found for account_id "${accountId}".` });
          controller.close();
          return;
        }

        const { brief } = await runProspectingAgent({
          account_intelligence: accountIntelligence.brief,
          qualification: latestQualification.qualification,
          humanDecision: latestQualification.humanDecision,
          client,
          onEvent: (entry) => send("log", entry),
        });

        const saved = await saveProspectingBrief({
          accountId,
          qualificationId: latestQualification.qualification_id,
          clientId: client.client_id,
          brief,
        });

        send("complete", { brief: saved });
      } catch (err) {
        if (err instanceof ProspectingNotEligibleError) {
          send("error", { message: err.message });
        } else if (err instanceof ProspectingAgentError) {
          send("error", { message: err.message, logs: err.logs });
        } else {
          const message = err instanceof Error ? err.message : "Unexpected error while preparing this prospecting brief.";
          console.error("Prospecting stream failed:", err);
          send("error", { message });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
}
