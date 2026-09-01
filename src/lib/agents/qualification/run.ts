import Anthropic from "@anthropic-ai/sdk";
import type {
  ClientConfig,
  AccountIntelligenceComplete,
  OpportunityQualificationComplete,
  RunLogEntry,
} from "../shared/types";
import { buildQualificationSystemPrompt } from "./system-prompt";
import { qualificationTools } from "./tools";

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 8192; // same lesson as Agent #1 — leave real room for a full explained decision
const MAX_ITERATIONS = 4; // no exploratory tools here, so this should converge in 1-2 calls;
  // kept as a safety cap only, not an expected ceiling

export interface QualificationInput {
  account_intelligence: AccountIntelligenceComplete;
  client: ClientConfig;
  what_we_sell?: string; // defaults to client.what_we_sell if not overridden for this specific deal
  lead_source?: string;
  enquiry_notes?: string;
  estimated_deal_value?: string;
  onEvent?: (entry: RunLogEntry) => void;
}

export interface QualificationRunResult {
  qualification: OpportunityQualificationComplete;
  logs: RunLogEntry[];
}

export class QualificationAgentError extends Error {
  constructor(message: string, public readonly logs: RunLogEntry[]) {
    super(message);
    this.name = "QualificationAgentError";
  }
}

export async function runQualificationAgent(input: QualificationInput): Promise<QualificationRunResult> {
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const logs: RunLogEntry[] = [];
  const log = (step: string, detail: unknown) => {
    const entry: RunLogEntry = { step, detail, at: new Date().toISOString() };
    logs.push(entry);
    input.onEvent?.(entry);
  };

  log("reading_account_intelligence", { company_name: input.account_intelligence.company_name });
  log("loading_icp", { client_name: input.client.client_name });

  const systemPrompt = buildQualificationSystemPrompt(input.client);

  const userMessage = [
    `Evaluate this opportunity: ${input.account_intelligence.company_name}`,
    "",
    "ACCOUNT_INTELLIGENCE_COMPLETE (from the Account Intelligence Agent):",
    JSON.stringify(input.account_intelligence, null, 2),
    "",
    `What we're selling into this opportunity: ${input.what_we_sell ?? input.client.what_we_sell}`,
    input.lead_source ? `Lead source: ${input.lead_source}` : "Lead source: not provided",
    input.enquiry_notes ? `Enquiry / notes: ${input.enquiry_notes}` : "Enquiry / notes: none provided",
    input.estimated_deal_value ? `Estimated deal value: ${input.estimated_deal_value}` : "Estimated deal value: not provided",
  ].join("\n");

  const messages: Anthropic.Messages.MessageParam[] = [{ role: "user", content: userMessage }];

  let submitted: Record<string, unknown> | null = null;

  for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration++) {
    log("model_call", { iteration });

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: systemPrompt,
      tools: qualificationTools,
      messages,
    });

    log("model_response", { iteration, stop_reason: response.stop_reason });

    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason === "max_tokens") {
      log("model_truncated_max_tokens", { iteration });
      break;
    }

    if (response.stop_reason !== "tool_use") {
      break;
    }

    const toolUseBlocks = response.content.filter(
      (b): b is Anthropic.Messages.ToolUseBlock => b.type === "tool_use"
    );
    const toolResults: Anthropic.Messages.ToolResultBlockParam[] = [];

    for (const block of toolUseBlocks) {
      if (block.name === "submit_opportunity_qualification") {
        log("tool_call:submit_qualification", { fields: Object.keys(block.input as object) });
        submitted = block.input as Record<string, unknown>;
        toolResults.push({ type: "tool_result", tool_use_id: block.id, content: "Qualification received." });
      } else {
        log("tool_call:unknown", { name: block.name });
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: `Unknown tool: ${block.name}`,
          is_error: true,
        });
      }
    }

    if (toolResults.length > 0) {
      messages.push({ role: "user", content: toolResults });
    }

    if (submitted) {
      log("agent_complete", { iterations: iteration });
      break;
    }
  }

  if (!submitted) {
    log("agent_failed", { reason: "No qualification submitted within iteration limit." });
    throw new QualificationAgentError(
      `Qualification Agent did not produce a decision for "${input.account_intelligence.company_name}" within ${MAX_ITERATIONS} iterations.`,
      logs
    );
  }

  // Same defensive check as Agent #1 — the model is asked to make the total
  // equal the sum of its own six components, nothing enforces that at the
  // schema level.
  const q = submitted.qualification as { score: number } | undefined;
  const components = submitted.score_components as Record<string, number> | undefined;
  if (q && components) {
    const sum = Object.values(components).reduce((a, b) => a + b, 0);
    if (sum !== q.score) {
      log("score_mismatch_warning", { stated_score: q.score, component_sum: sum, components });
    }
  }

  const qualification: OpportunityQualificationComplete = {
    account_id: input.account_intelligence.account_id,
    ...(submitted as Omit<OpportunityQualificationComplete, "account_id">),
  };

  return { qualification, logs };
}
