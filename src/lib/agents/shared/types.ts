// Shared data contracts for the GrowthAspire AI Sales Workforce.
// These mirror the schemas in growthaspire-ai-sales-workforce-v1-scope.md exactly.
// Agent #1 produces AccountIntelligenceComplete; Agent #2 consumes it and produces
// OpportunityQualificationComplete. Neither agent should invent fields outside these shapes.

export interface ClientConfig {
  client_id: string;
  client_name: string;
  what_we_sell: string;
  icp: {
    industry: string;
    revenue_band: string;
    geography: string;
    target_personas: string[];
    relevant_problems: string[];
    minimum_opportunity_size: string;
  };
  qualification_thresholds: {
    priority_qualified: number; // default 80
    qualified: number; // default 65
    nurture_investigate: number; // default 45
    hold: number; // default 25
    minimum_research_relevance_to_qualify: number; // 0-100; Agent #1's research_relevance.score
    // must meet this floor before Agent #2 runs at all. 0 = always run Agent #2.
    // This is a cost control for batch mode, not a correctness gate — Agent #2
    // already handles thin research gracefully on its own.
  };
  strategic_account_exceptions: string[];
  branding: {
    logo_url: string;
    primary_color: string;
  };
}

export type ConfidenceBand = "LOW" | "MEDIUM" | "HIGH";
export type SalesRelevance = "LOW" | "MEDIUM" | "HIGH";

export interface Signal {
  signal: string;
  evidence: string;
  date: string;
  source: string;
  sales_relevance: SalesRelevance;
}

export interface Hypothesis {
  hypothesis: string;
  evidence: string;
  interpretation: string;
  assumption: string;
  confidence: ConfidenceBand;
  validate_by_asking: string;
}

export interface Stakeholders {
  verified_people: Array<{ name: string; role: string; source: string }>;
  likely_personas: Array<{ role: string; relevance: SalesRelevance; likely_concern: string }>;
}

export interface AccountIntelligenceComplete {
  account_id: string;
  company_name: string;
  company_snapshot: {
    industry: string;
    size: string;
    headquarters: string;
    locations: string[];
    products: string[];
    markets: string[];
    capabilities: string[];
  };
  research_relevance: {
    score: number;
    band: SalesRelevance;
    components: {
      company_fit: number; // /25
      problem_relevance: number; // /25
      trigger_strength: number; // /20
      stakeholder_visibility: number; // /15
      evidence_quality: number; // /15
    };
  };
  research_confidence: { score: number; band: ConfidenceBand };
  signals: Signal[];
  hypotheses: Hypothesis[];
  stakeholders: Stakeholders;
  conversation_angles: string[];
  discovery_questions: string[];
  unknowns: string[];
  recommended_next_action: string;
  sources: string[];
}

export type QualificationStatus =
  | "PRIORITY_QUALIFIED"
  | "QUALIFIED"
  | "INVESTIGATE"
  | "NURTURE"
  | "HOLD"
  | "REJECT"
  | "HUMAN_REVIEW";

export interface OpportunityQualificationComplete {
  account_id: string;
  company_name: string;
  qualification: {
    status: QualificationStatus;
    score: number; // 0-100, NOT a win probability
    confidence: number; // 0-100
  };
  score_components: {
    icp_fit: number; // /20
    problem_relevance: number; // /20
    timing_trigger: number; // /15
    stakeholder_access: number; // /15
    buying_intent: number; // /15
    commercial_potential: number; // /15
  };
  verified_facts: string[];
  assumptions: string[];
  unknowns: string[];
  qualification_risks: string[];
  questions_to_validate: string[];
  recommended_next_action: string;
  human_review: { required: boolean; reason: string };
}

// Inputs a salesperson supplies for Agent #2 alongside ACCOUNT_INTELLIGENCE_COMPLETE
export interface QualificationRequestInputs {
  account_intelligence: AccountIntelligenceComplete;
  what_we_sell: string;
  lead_source?: string;
  enquiry_notes?: string;
  estimated_deal_value?: string;
}

// Agent #3 v1: consumes an ALREADY-approved AccountIntelligenceComplete +
// OpportunityQualificationComplete (human_decision === "APPROVE" required —
// enforced server-side, not just by convention) and synthesizes the best
// prospecting angle from evidence that already exists. It does not discover
// new companies or new facts — that's the deferred "independent Mode A".
export type AngleType =
  | "TRIGGER_BASED"
  | "PROBLEM_BASED"
  | "BENCHMARK_BASED"
  | "ROLE_BASED"
  | "GROWTH_BASED"
  | "RISK_BASED"
  | "OPPORTUNITY_BASED";

export type ProspectingChannel = "EMAIL" | "LINKEDIN" | "PHONE" | "PARTNER_INTRODUCTION" | "MULTI_CHANNEL";

export interface ProspectingAngleCandidate {
  angle_type: AngleType;
  angle_text: string;
}

export interface ProspectingBriefComplete {
  account_id: string;
  company_name: string;
  angle_candidates: ProspectingAngleCandidate[]; // 2-3 candidates considered
  recommended_angle: ProspectingAngleCandidate;
  why_this_angle: string; // why it beats the other candidates
  angle_quality_check: {
    specific: boolean;
    credible: boolean;
    commercially_relevant: boolean;
    respectful: boolean;
    leaves_room_for_validation: boolean;
  };
  primary_persona: { role: string; reason: string };
  secondary_persona: { role: string; reason: string } | null;
  commercial_persona: { role: string; reason: string } | null;
  recommended_channel: { channel: ProspectingChannel; reason: string };
  opening_question: string;
  confidence: number; // 0-100 — reflects evidence strength behind the angle, not the model's fluency
}

// A single audit-log entry from either agent's run. Kept here (not in run.ts)
// because run.ts imports the Anthropic SDK — a client component importing
// RunLogEntry from run.ts would pull server-only code into the browser bundle.
export interface RunLogEntry {
  step: string;
  detail: unknown;
  at: string; // ISO timestamp
}
