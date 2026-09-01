// Mirrors OpportunityQualificationComplete in shared/types.ts.
// Agent #2 has no exploratory tools (it must not redo research), so this is
// the only tool it's given — the model reasons over the supplied context
// and submits its structured decision.

export const submitOpportunityQualificationTool = {
  name: "submit_opportunity_qualification",
  description:
    "Call this exactly once, when your evaluation is complete, to submit the final structured qualification decision.",
  input_schema: {
    type: "object" as const,
    properties: {
      company_name: { type: "string" as const },
      qualification: {
        type: "object" as const,
        properties: {
          status: {
            type: "string" as const,
            enum: [
              "PRIORITY_QUALIFIED",
              "QUALIFIED",
              "INVESTIGATE",
              "NURTURE",
              "HOLD",
              "REJECT",
              "HUMAN_REVIEW",
            ],
          },
          score: { type: "number" as const, description: "0-100, must equal the sum of the six score_components" },
          confidence: { type: "number" as const, description: "0-100 — NOT a win probability" },
        },
        required: ["status", "score", "confidence"],
      },
      score_components: {
        type: "object" as const,
        description: "Every component must be explainable via evidence, since this backs the WHY? interaction.",
        properties: {
          icp_fit: { type: "number" as const, description: "0-20" },
          problem_relevance: { type: "number" as const, description: "0-20" },
          timing_trigger: { type: "number" as const, description: "0-15" },
          stakeholder_access: { type: "number" as const, description: "0-15" },
          buying_intent: { type: "number" as const, description: "0-15" },
          commercial_potential: { type: "number" as const, description: "0-15" },
        },
        required: [
          "icp_fit",
          "problem_relevance",
          "timing_trigger",
          "stakeholder_access",
          "buying_intent",
          "commercial_potential",
        ],
      },
      verified_facts: { type: "array" as const, items: { type: "string" as const } },
      assumptions: { type: "array" as const, items: { type: "string" as const } },
      unknowns: { type: "array" as const, items: { type: "string" as const } },
      qualification_risks: { type: "array" as const, items: { type: "string" as const } },
      questions_to_validate: {
        type: "array" as const,
        description: "3-7 highest-value questions that would most improve this qualification decision.",
        items: { type: "string" as const },
      },
      recommended_next_action: { type: "string" as const },
      human_review: {
        type: "object" as const,
        properties: {
          required: { type: "boolean" as const },
          reason: { type: "string" as const, description: "Empty string if not required." },
        },
        required: ["required", "reason"],
      },
    },
    required: [
      "company_name",
      "qualification",
      "score_components",
      "verified_facts",
      "assumptions",
      "unknowns",
      "qualification_risks",
      "questions_to_validate",
      "recommended_next_action",
      "human_review",
    ],
  },
};

export const qualificationTools = [submitOpportunityQualificationTool];
