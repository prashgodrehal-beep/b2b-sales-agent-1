const ANGLE_TYPE_ENUM = [
  "TRIGGER_BASED",
  "PROBLEM_BASED",
  "BENCHMARK_BASED",
  "ROLE_BASED",
  "GROWTH_BASED",
  "RISK_BASED",
  "OPPORTUNITY_BASED",
] as const;

const angleCandidateSchema = {
  type: "object" as const,
  properties: {
    angle_type: { type: "string" as const, enum: [...ANGLE_TYPE_ENUM] },
    angle_text: { type: "string" as const },
  },
  required: ["angle_type", "angle_text"],
};

const personaSchema = {
  type: "object" as const,
  properties: {
    role: { type: "string" as const },
    reason: { type: "string" as const },
  },
  required: ["role", "reason"],
};

export const submitProspectingBriefTool = {
  name: "submit_prospecting_brief",
  description:
    "Call this exactly once, when your analysis is complete, to submit the final prospecting brief.",
  input_schema: {
    type: "object" as const,
    properties: {
      company_name: { type: "string" as const },
      angle_candidates: {
        type: "array" as const,
        description: "2-3 angle candidates considered, drawn only from evidence already present in the supplied data.",
        items: angleCandidateSchema,
        minItems: 2,
        maxItems: 3,
      },
      recommended_angle: angleCandidateSchema,
      why_this_angle: { type: "string" as const, description: "Why this beats the other candidates." },
      angle_quality_check: {
        type: "object" as const,
        description: "Your honest self-assessment against the five-part quality test.",
        properties: {
          specific: { type: "boolean" as const },
          credible: { type: "boolean" as const },
          commercially_relevant: { type: "boolean" as const },
          respectful: { type: "boolean" as const },
          leaves_room_for_validation: { type: "boolean" as const },
        },
        required: ["specific", "credible", "commercially_relevant", "respectful", "leaves_room_for_validation"],
      },
      primary_persona: personaSchema,
      secondary_persona: {
        anyOf: [personaSchema, { type: "null" as const }],
        description: "Pass null if no secondary persona is identifiable from the supplied data.",
      },
      commercial_persona: {
        anyOf: [personaSchema, { type: "null" as const }],
        description: "Pass null if no commercial/procurement persona is identifiable or relevant.",
      },
      recommended_channel: {
        type: "object" as const,
        properties: {
          channel: { type: "string" as const, enum: ["EMAIL", "LINKEDIN", "PHONE", "PARTNER_INTRODUCTION", "MULTI_CHANNEL"] },
          reason: { type: "string" as const },
        },
        required: ["channel", "reason"],
      },
      opening_question: { type: "string" as const },
      confidence: { type: "number" as const, description: "0-100 — reflects evidence strength, not conversational fluency." },
    },
    required: [
      "company_name",
      "angle_candidates",
      "recommended_angle",
      "why_this_angle",
      "angle_quality_check",
      "primary_persona",
      "secondary_persona",
      "commercial_persona",
      "recommended_channel",
      "opening_question",
      "confidence",
    ],
  },
};

export const prospectingTools = [submitProspectingBriefTool];
