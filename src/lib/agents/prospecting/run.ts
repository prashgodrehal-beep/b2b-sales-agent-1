import Anthropic from "@anthropic-ai/sdk";
import type {
  ClientConfig,
  AccountIntelligenceComplete,
  OpportunityQualificationComplete,
  ProspectingBriefComplete,
  RunLogEntry,
} from "../shared/types";
import { buildProspectingSystemPrompt, buildProspectingUserMessage } from "./system-prompt";
import { prospectingTools } from "./tools";

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 8192;
const MAX_ITERATIONS = 4; // no exploratory tools — should converge in 1-2 calls, same as Agent #2

export class ProspectingNotEligibleError extends Error {}

export interface ProspectingInput {
  account_intelligence: AccountIntelligenceComplete;
  qualification: OpportunityQualificationComplete;
  humanDecision: string | null; // whatever is currently recorded in the DB for this qualification
  client: ClientConfig;
  onEvent?: (entry: RunLogEntry) => void;
}

export interface ProspectingRunResult {
  brief: ProspectingBriefComplete;
  logs: RunLogEntry[];
}

export class ProspectingAgentError extends Error {
  constructor(message: string, public readonly logs: RunLogEntry[]) {
    super(message);
    this.name = "ProspectingAgentError";
  }
}

export async function runProspectingAgent(input: ProspectingInput): Promise<ProspectingRunResult> {
  // Hard eligibility gate — enforced here, not left to the model's judgment
  // or to the UI merely hiding a button. Per the scoping decision: only
  // human-approved accounts are eligible for a prospecting brief.
  if (input.humanDecision !== "APPROVE") {
    throw new ProspectingNotEligibleError(
      `Account is not eligible for a prospecting brief — human_decision is "${input.humanDecision ?? "none recorded"}", not APPROVE.`
    );
  }

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const logs: RunLogEntry[] = [];
  const log = (step: string, detail: unknown) => {
    const entry: RunLogEntry = { step, detail, at: new Date().toISOString() };
    logs.push(entry);
    input.onEvent?.(entry);
  };

  log("checking_eligibility", { human_decision: input.humanDecision });
  log("reading_approved_research", { company_name: input.account_intelligence.company_name });

  const systemPrompt = buildProspectingSystemPrompt(input.client);
  const userMessage = buildProspectingUserMessage(input.account_intelligence, input.qualification);

  const messages: Anthropic.Messages.MessageParam[] = [{ role: "user", content: userMessage }];
  let submitted: Record<string, unknown> | null = null;

  for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration++) {
    log("model_call", { iteration });

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: systemPrompt,
      tools: prospectingTools,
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
      if (block.name === "submit_prospecting_brief") {
        log("tool_call:submit_brief", { fields: Object.keys(block.input as object) });
        submitted = block.input as Record<string, unknown>;
        toolResults.push({ type: "tool_result", tool_use_id: block.id, content: "Prospecting brief received." });
      } else {
        log("tool_call:unknown", { name: block.name });
        toolResults.push({ type: "tool_result", tool_use_id: block.id, content: `Unknown tool: ${block.name}`, is_error: true });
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
    log("agent_failed", { reason: "No prospecting brief submitted within iteration limit." });
    throw new ProspectingAgentError(
      `Prospecting Agent did not produce a brief for "${input.account_intelligence.company_name}" within ${MAX_ITERATIONS} iterations.`,
      logs
    );
  }

  const brief: ProspectingBriefComplete = {
    account_id: input.account_intelligence.account_id,
    ...(submitted as Omit<ProspectingBriefComplete, "account_id">),
  };

  return { brief, logs };
}
