// Tool definitions passed to the Anthropic Messages API.
// web_search is a server-side tool Anthropic executes itself — we never
// implement its logic. read_webpage and submit_account_intelligence_brief
// are client tools we execute ourselves in run.ts.

export const webSearchTool = {
  type: "web_search_20250305" as const,
  name: "web_search" as const,
};

export const readWebpageTool = {
  name: "read_webpage",
  description:
    "Fetch and read the text content of a specific URL — typically a page on the target company's own website (About, Products, Industries, Capabilities, News, Careers, Locations). Use this to verify or expand on something found via web_search, not as a first step.",
  input_schema: {
    type: "object" as const,
    properties: {
      url: {
        type: "string" as const,
        description: "The full URL to fetch, including https://",
      },
    },
    required: ["url"],
  },
};

// Mirrors AccountIntelligenceComplete in shared/types.ts minus account_id
// (assigned by our own code after the agent finishes, not by the model).
export const submitAccountIntelligenceBriefTool = {
  name: "submit_account_intelligence_brief",
  description:
    "Call this exactly once, when research is complete, to submit the final structured Account Intelligence Brief. Do not call it more than once.",
  input_schema: {
    type: "object" as const,
    properties: {
      company_name: { type: "string" as const },
      company_snapshot: {
        type: "object" as const,
        properties: {
          industry: { type: "string" as const },
          size: { type: "string" as const },
          headquarters: { type: "string" as const },
          locations: { type: "array" as const, items: { type: "string" as const } },
          products: { type: "array" as const, items: { type: "string" as const } },
          markets: { type: "array" as const, items: { type: "string" as const } },
          capabilities: { type: "array" as const, items: { type: "string" as const } },
        },
        required: ["industry", "size", "headquarters", "locations", "products", "markets", "capabilities"],
      },
      research_relevance: {
        type: "object" as const,
        properties: {
          score: { type: "number" as const, description: "0-100, must equal the sum of the five components" },
          band: { type: "string" as const, enum: ["LOW", "MEDIUM", "HIGH"] },
          components: {
            type: "object" as const,
            description: "Every component must be explainable — don't assign a number without a reason, since this is what the WHY? interaction shows.",
            properties: {
              company_fit: { type: "number" as const, description: "0-25: does this company resemble the target market?" },
              problem_relevance: { type: "number" as const, description: "0-25: is the client's solution category plausibly relevant here?" },
              trigger_strength: { type: "number" as const, description: "0-20: how strong/current are the signals found?" },
              stakeholder_visibility: { type: "number" as const, description: "0-15: could relevant personas/stakeholders be identified?" },
              evidence_quality: { type: "number" as const, description: "0-15: how strong and credible is the underlying evidence?" },
            },
            required: ["company_fit", "problem_relevance", "trigger_strength", "stakeholder_visibility", "evidence_quality"],
          },
        },
        required: ["score", "band", "components"],
      },
      research_confidence: {
        type: "object" as const,
        properties: {
          score: { type: "number" as const, description: "0-100" },
          band: { type: "string" as const, enum: ["LOW", "MEDIUM", "HIGH"] },
        },
        required: ["score", "band"],
      },
      signals: {
        type: "array" as const,
        items: {
          type: "object" as const,
          properties: {
            signal: { type: "string" as const },
            evidence: { type: "string" as const },
            date: { type: "string" as const },
            source: { type: "string" as const },
            sales_relevance: { type: "string" as const, enum: ["LOW", "MEDIUM", "HIGH"] },
          },
          required: ["signal", "evidence", "date", "source", "sales_relevance"],
        },
      },
      hypotheses: {
        type: "array" as const,
        items: {
          type: "object" as const,
          properties: {
            hypothesis: { type: "string" as const },
            evidence: { type: "string" as const },
            interpretation: { type: "string" as const },
            assumption: { type: "string" as const },
            confidence: { type: "string" as const, enum: ["LOW", "MEDIUM", "HIGH"] },
            validate_by_asking: { type: "string" as const },
          },
          required: ["hypothesis", "evidence", "interpretation", "assumption", "confidence", "validate_by_asking"],
        },
      },
      stakeholders: {
        type: "object" as const,
        properties: {
          verified_people: {
            type: "array" as const,
            items: {
              type: "object" as const,
              properties: {
                name: { type: "string" as const },
                role: { type: "string" as const },
                source: { type: "string" as const },
              },
              required: ["name", "role", "source"],
            },
          },
          likely_personas: {
            type: "array" as const,
            items: {
              type: "object" as const,
              properties: {
                role: { type: "string" as const },
                relevance: { type: "string" as const, enum: ["LOW", "MEDIUM", "HIGH"] },
                likely_concern: { type: "string" as const },
              },
              required: ["role", "relevance", "likely_concern"],
            },
          },
        },
        required: ["verified_people", "likely_personas"],
      },
      conversation_angles: { type: "array" as const, items: { type: "string" as const } },
      discovery_questions: { type: "array" as const, items: { type: "string" as const } },
      unknowns: { type: "array" as const, items: { type: "string" as const } },
      recommended_next_action: { type: "string" as const },
      sources: { type: "array" as const, items: { type: "string" as const } },
    },
    required: [
      "company_name",
      "company_snapshot",
      "research_relevance",
      "research_confidence",
      "signals",
      "hypotheses",
      "stakeholders",
      "conversation_angles",
      "discovery_questions",
      "unknowns",
      "recommended_next_action",
      "sources",
    ],
  },
};

export const accountIntelligenceTools = [webSearchTool, readWebpageTool, submitAccountIntelligenceBriefTool];
