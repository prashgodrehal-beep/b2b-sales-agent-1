// Standalone test runner for the Prospecting Agent. Takes a saved
// AccountIntelligenceComplete and OpportunityQualificationComplete JSON pair,
// plus an explicit --human_decision flag since local testing has no database
// to read a recorded decision from.
//
//   npm run test:agent3 -- ./test-data/signaltron-brief.json ./test-data/signaltron-qualification.json --human_decision=APPROVE

import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync } from "fs";
import { runProspectingAgent, ProspectingAgentError, ProspectingNotEligibleError } from "../src/lib/agents/prospecting/run";
import type { AccountIntelligenceComplete, OpportunityQualificationComplete, ClientConfig } from "../src/lib/agents/shared/types";

const args = process.argv.slice(2);
const [briefPath, qualificationPath] = args;

function getFlag(name: string): string | undefined {
  const prefix = `--${name}=`;
  return args.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

if (!briefPath || !qualificationPath) {
  console.error(
    "Usage: npm run test:agent3 -- ./brief.json ./qualification.json [--human_decision=APPROVE]"
  );
  process.exit(1);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Missing ANTHROPIC_API_KEY. Add it to .env.local or export it in your shell.");
  process.exit(1);
}

let accountIntelligence: AccountIntelligenceComplete;
let qualification: OpportunityQualificationComplete;
try {
  accountIntelligence = JSON.parse(readFileSync(briefPath, "utf-8"));
  qualification = JSON.parse(readFileSync(qualificationPath, "utf-8"));
} catch (err) {
  console.error("Could not read/parse input files:", err);
  process.exit(1);
}

const leadSocConfig: ClientConfig = {
  client_id: "test-local",
  client_name: "LeadSoc",
  what_we_sell: "End-to-end engineering solutions across VLSI, Embedded Systems, Software, and Cloud",
  icp: {
    industry: "Industrial Manufacturing, Engineering, Automotive OEM",
    revenue_band: "₹25Cr+",
    geography: "India, United States",
    target_personas: ["Engineering Head", "Operations Head", "Founder"],
    relevant_problems: ["Lack of expert engineering staff", "Urgent delivery / design bandwidth shortage"],
    minimum_opportunity_size: "₹50L",
  },
  qualification_thresholds: { priority_qualified: 80, qualified: 65, nurture_investigate: 45, hold: 25, minimum_research_relevance_to_qualify: 0 },
  strategic_account_exceptions: [],
  branding: { logo_url: "", primary_color: "#0F172A" },
};

async function main() {
  const humanDecision = getFlag("human_decision") ?? null;
  console.log(`\nPreparing prospecting brief for "${accountIntelligence.company_name}" (human_decision=${humanDecision})...\n`);

  try {
    const result = await runProspectingAgent({
      account_intelligence: accountIntelligence,
      qualification,
      humanDecision,
      client: leadSocConfig,
    });

    console.log("=== AGENT ACTIVITY LOG ===");
    for (const entry of result.logs) {
      console.log(`[${entry.at}] ${entry.step}`, JSON.stringify(entry.detail));
    }

    console.log("\n=== PROSPECTING BRIEF ===");
    console.log(JSON.stringify(result.brief, null, 2));
  } catch (err) {
    if (err instanceof ProspectingNotEligibleError) {
      console.error("\nNot eligible:", err.message);
    } else if (err instanceof ProspectingAgentError) {
      console.error("\nAgent did not complete:", err.message);
      console.log("\n=== PARTIAL LOG ===");
      for (const entry of err.logs) {
        console.log(`[${entry.at}] ${entry.step}`, JSON.stringify(entry.detail));
      }
    } else {
      console.error("\nUnexpected error:", err);
    }
    process.exit(1);
  }
}

main();
