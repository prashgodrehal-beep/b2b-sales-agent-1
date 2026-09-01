// Standalone test runner for the Account Intelligence Agent — no UI, no
// database, no Vercel deploy required. Run with:
//
//   npm run test:agent1 -- "Bharat Forge" "https://www.bharatforge.com"
//
// Requires ANTHROPIC_API_KEY in your environment (or .env.local, loaded below).

import { config } from "dotenv";
config({ path: ".env.local" });

import { runAccountIntelligenceAgent, AccountIntelligenceAgentError } from "../src/lib/agents/account-intelligence/run";
import type { ClientConfig } from "../src/lib/agents/shared/types";

const [, , companyName, companyWebsite] = process.argv;

if (!companyName) {
  console.error('Usage: npm run test:agent1 -- "Company Name" "https://company-website.com"');
  process.exit(1);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Missing ANTHROPIC_API_KEY. Add it to .env.local or export it in your shell.");
  process.exit(1);
}

// LeadSoc's real config — kept in sync manually with the Supabase seed for now.
// Once client configs are read from the database (Milestone 3+), this hardcoded
// copy goes away.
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
  qualification_thresholds: {
    priority_qualified: 80,
    qualified: 65,
    nurture_investigate: 45,
    hold: 25,
    minimum_research_relevance_to_qualify: 0,
  },
  strategic_account_exceptions: [],
  branding: { logo_url: "", primary_color: "#0F172A" },
};

async function main() {
  console.log(`\nResearching "${companyName}"...\n`);

  try {
    const result = await runAccountIntelligenceAgent({
      company_name: companyName,
      company_website: companyWebsite,
      client: leadSocConfig,
    });

    console.log("=== AGENT ACTIVITY LOG ===");
    for (const entry of result.logs) {
      console.log(`[${entry.at}] ${entry.step}`, JSON.stringify(entry.detail));
    }

    console.log("\n=== ACCOUNT INTELLIGENCE BRIEF ===");
    console.log(JSON.stringify(result.brief, null, 2));

    console.log(`\nDone in ${result.iterations} model call(s).`);
  } catch (err) {
    if (err instanceof AccountIntelligenceAgentError) {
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
