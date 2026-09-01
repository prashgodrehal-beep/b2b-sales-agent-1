import { NextRequest } from "next/server";
import { runAccountIntelligenceAgent, AccountIntelligenceAgentError } from "@/lib/agents/account-intelligence/run";
import { getClientConfigByName } from "@/lib/db/client-config";
import { saveAccountIntelligenceRun } from "@/lib/db/account-intelligence-repo";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

// GET (not POST) so the browser can use a native EventSource, which only
// supports GET. Company/website/client go in the query string — none of
// this is sensitive, so that's not a concern here.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const companyName = searchParams.get("company_name")?.trim();
  const companyWebsite = searchParams.get("company_website")?.trim() || undefined;
  const clientName = searchParams.get("client_name")?.trim() || "LeadSoc";

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      if (!companyName) {
        send("error", { message: "company_name is required." });
        controller.close();
        return;
      }

      try {
        const client = await getClientConfigByName(clientName);
        if (!client) {
          send("error", { message: `No client config found for "${clientName}".` });
          controller.close();
          return;
        }

        const { brief, logs } = await runAccountIntelligenceAgent({
          company_name: companyName,
          company_website: companyWebsite,
          client,
          onEvent: (entry) => send("log", entry),
        });

        const savedBrief = await saveAccountIntelligenceRun({
          clientId: client.client_id,
          companyWebsite,
          brief,
          logs,
        });

        send("complete", { brief: savedBrief });
      } catch (err) {
        if (err instanceof AccountIntelligenceAgentError) {
          send("error", { message: err.message, logs: err.logs });
        } else {
          const message = err instanceof Error ? err.message : "Unexpected error while researching this account.";
          console.error("Account Intelligence stream failed:", err);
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
