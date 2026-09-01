import Anthropic from "@anthropic-ai/sdk";
import type { ClientConfig, AccountIntelligenceComplete, RunLogEntry } from "../shared/types";
import { buildAccountIntelligenceSystemPrompt } from "./system-prompt";
import { accountIntelligenceTools } from "./tools";
import { readWebpage } from "./read-webpage";

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 8192; // was 4096 — a turn with several web_search results plus the
  // final structured brief JSON can genuinely need more room; 4096 was cutting the
  // model off before it could call submit_account_intelligence_brief (seen in testing:
  // stop_reason "max_tokens" on iteration 3 with a real company). Increase again if
  // this still happens on larger companies.
const MAX_ITERATIONS = 12; // safety cap — a real run should finish well before this

export interface AccountIntelligenceInput {
  company_name: string;
  company_website?: string;
  client: ClientConfig;
  onEvent?: (entry: RunLogEntry) => void; // called live, in addition to the final logs array
}

export interface AccountIntelligenceRunResult {
  brief: AccountIntelligenceComplete;
  logs: RunLogEntry[];
  iterations: number;
}

export class AccountIntelligenceAgentError extends Error {
  constructor(message: string, public readonly logs: RunLogEntry[]) {
    super(message);
    this.name = "AccountIntelligenceAgentError";
  }
}

export async function runAccountIntelligenceAgent(
  input: AccountIntelligenceInput
): Promise<AccountIntelligenceRunResult> {
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const logs: RunLogEntry[] = [];
  const log = (step: string, detail: unknown) => {
    const entry: RunLogEntry = { step, detail, at: new Date().toISOString() };
    logs.push(entry);
    input.onEvent?.(entry);
  };

  const systemPrompt = buildAccountIntelligenceSystemPrompt(input.client);

  const userMessage = [
    `Research this company: ${input.company_name}`,
    input.company_website ? `Website: ${input.company_website}` : "Website: not provided — find it yourself if possible.",
    `What ${input.client.client_name} sells: ${input.client.what_we_sell}`,
  ].join("\n");

  log("agent_start", { company_name: input.company_name, company_website: input.company_website });

  const messages: Anthropic.Messages.MessageParam[] = [{ role: "user", content: userMessage }];

  let submittedBrief: Record<string, unknown> | null = null;

  for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration++) {
    log("model_call", { iteration });

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: systemPrompt,
      tools: accountIntelligenceTools,
      messages,
    });

    log("model_response", {
      iteration,
      stop_reason: response.stop_reason,
      content_types: response.content.map((b) => b.type),
    });

    // Surface each real web_search call and its results as its own event —
    // this is what makes the activity trace show actual queries rather than
    // a generic "searching..." placeholder.
    for (const block of response.content) {
      if (block.type === "server_tool_use" && block.name === "web_search") {
        const query = (block.input as { query?: string })?.query ?? "";
        log("tool_call:web_search", { query });
      } else if (block.type === "web_search_tool_result") {
        if (Array.isArray(block.content)) {
          log("tool_result:web_search", {
            result_count: block.content.length,
            titles: block.content.slice(0, 5).map((r) => r.title),
          });
        } else {
          log("tool_result:web_search", { error: block.content.error_code });
        }
      }
    }

    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason === "max_tokens") {
      log("model_truncated_max_tokens", {
        iteration,
        note: "Model ran out of output tokens mid-turn before finishing. Increase MAX_TOKENS if this recurs.",
      });
      break;
    }

    if (response.stop_reason !== "tool_use") {
      // Model stopped without submitting a brief — treat as incomplete research
      // rather than guessing at a result.
      break;
    }

    const toolUseBlocks = response.content.filter(
      (b): b is Anthropic.Messages.ToolUseBlock => b.type === "tool_use"
    );

    const toolResults: Anthropic.Messages.ToolResultBlockParam[] = [];

    for (const block of toolUseBlocks) {
      if (block.name === "read_webpage") {
        const { url } = block.input as { url: string };
        log("tool_call:read_webpage", { url });
        const result = await readWebpage(url);
        log("tool_result:read_webpage", result.ok ? { url, ok: true, chars: result.text?.length ?? 0 } : result);
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: result.ok ? result.text ?? "" : `Error reading ${url}: ${result.error}`,
          is_error: !result.ok,
        });
      } else if (block.name === "submit_account_intelligence_brief") {
        log("tool_call:submit_brief", { fields: Object.keys(block.input as object) });
        submittedBrief = block.input as Record<string, unknown>;
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: "Brief received.",
        });
      } else {
        // web_search is server-executed by Anthropic and won't appear here;
        // anything else is unexpected.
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

    if (submittedBrief) {
      log("agent_complete", { iterations: iteration });
      break;
    }
  }

  if (!submittedBrief) {
    log("agent_failed", { reason: "No brief submitted within iteration limit." });
    throw new AccountIntelligenceAgentError(
      `Account Intelligence Agent did not produce a brief for "${input.company_name}" within ${MAX_ITERATIONS} iterations.`,
      logs
    );
  }

  // Defensive check — the model is asked to make research_relevance.score equal the
  // sum of its own five components, but nothing enforces that at the schema level.
  // Log a warning rather than silently trusting mismatched arithmetic; this doesn't
  // block the brief since the components themselves are still the useful, explainable part.
  const relevance = submittedBrief.research_relevance as
    | { score: number; components: Record<string, number> }
    | undefined;
  if (relevance?.components) {
    const componentSum = Object.values(relevance.components).reduce((a, b) => a + b, 0);
    if (componentSum !== relevance.score) {
      log("score_mismatch_warning", {
        stated_score: relevance.score,
        component_sum: componentSum,
        components: relevance.components,
      });
    }
  }

  const brief: AccountIntelligenceComplete = {
    account_id: "", // assigned by the caller when persisting to Supabase
    ...(submittedBrief as Omit<AccountIntelligenceComplete, "account_id">),
  };

  return { brief, logs, iterations: logs.filter((l) => l.step === "model_call").length };
}
