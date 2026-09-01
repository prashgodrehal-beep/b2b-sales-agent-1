"use client";

import { useState } from "react";
import type { OpportunityQualificationComplete } from "@/lib/agents/shared/types";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-800 pt-6 mt-6">
      <h2 className="text-xs uppercase tracking-widest text-slate-500 mb-3">{title}</h2>
      {children}
    </section>
  );
}

const STATUS_COLOR: Record<string, string> = {
  PRIORITY_QUALIFIED: "text-emerald-400",
  QUALIFIED: "text-emerald-400",
  INVESTIGATE: "text-amber-400",
  NURTURE: "text-amber-400",
  HOLD: "text-slate-400",
  REJECT: "text-red-400",
  HUMAN_REVIEW: "text-amber-400",
};

const COMPONENT_LABELS: Array<{ key: keyof OpportunityQualificationComplete["score_components"]; label: string; max: number }> = [
  { key: "icp_fit", label: "ICP Fit", max: 20 },
  { key: "problem_relevance", label: "Problem Relevance", max: 20 },
  { key: "timing_trigger", label: "Timing / Trigger", max: 15 },
  { key: "stakeholder_access", label: "Stakeholder Access", max: 15 },
  { key: "buying_intent", label: "Buying Intent", max: 15 },
  { key: "commercial_potential", label: "Commercial Potential", max: 15 },
];

interface QualificationViewProps {
  qualification: OpportunityQualificationComplete & { qualification_id?: string };
  onApproved?: () => void;
}

export function QualificationView({ qualification: q, onApproved }: QualificationViewProps) {
  const [decision, setDecision] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);

  async function recordDecision(decisionValue: string) {
    if (!q.qualification_id) return;
    setRecording(true);
    try {
      const res = await fetch("/api/opportunity-qualification/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qualification_id: q.qualification_id, decision: decisionValue }),
      });
      if (res.ok) {
        setDecision(decisionValue);
        if (decisionValue === "APPROVE") onApproved?.();
      }
    } finally {
      setRecording(false);
    }
  }

  return (
    <div className="max-w-2xl w-full text-slate-200">
      <h1 className="text-2xl font-semibold">{q.company_name}</h1>
      <p className="text-xs uppercase tracking-widest text-slate-500 mt-1">Opportunity Qualification</p>

      <div className="flex gap-8 mt-4">
        <div>
          <div className="text-2xl font-semibold">
            {q.qualification.score}/100{" "}
            <span className={STATUS_COLOR[q.qualification.status] ?? "text-slate-400"}>
              {q.qualification.status.replace(/_/g, " ")}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Reflects how strongly current evidence supports investing sales effort — not a win probability.
          </p>
        </div>
        <div>
          <div className="text-2xl font-semibold">{q.qualification.confidence}%</div>
          <p className="text-xs text-slate-500 mt-1">Qualification Confidence</p>
        </div>
      </div>

      <Section title="Why This Score">
        <ul className="text-sm space-y-1">
          {COMPONENT_LABELS.map(({ key, label, max }) => (
            <li key={key} className="flex justify-between">
              <span className="text-slate-300">{label}</span>
              <span className="text-slate-500">
                {q.score_components[key]}/{max}
              </span>
            </li>
          ))}
        </ul>
        <details className="text-xs text-slate-500 mt-3">
          <summary className="cursor-pointer hover:text-slate-300">Supporting evidence</summary>
          <ul className="mt-2 space-y-1 pl-3 list-disc list-inside">
            {q.verified_facts.map((f, i) => <li key={i}>{f}</li>)}
          </ul>
        </details>
      </Section>

      <Section title="Assumptions Made">
        <ul className="list-disc list-inside text-sm space-y-1 text-slate-300">
          {q.assumptions.map((a, i) => <li key={i}>{a}</li>)}
        </ul>
      </Section>

      <Section title="What We Still Don't Know">
        <ul className="list-disc list-inside text-sm space-y-1 text-slate-400">
          {q.unknowns.map((u, i) => <li key={i}>{u}</li>)}
        </ul>
      </Section>

      <Section title="Qualification Risks">
        <ul className="list-disc list-inside text-sm space-y-1 text-amber-300/90">
          {q.qualification_risks.map((r, i) => <li key={i}>{r}</li>)}
        </ul>
      </Section>

      <Section title="Questions To Validate">
        <ul className="list-disc list-inside text-sm space-y-1 text-slate-300">
          {q.questions_to_validate.map((qq, i) => <li key={i}>{qq}</li>)}
        </ul>
      </Section>

      <Section title="Recommended Next Action">
        <p className="text-sm text-slate-200">{q.recommended_next_action}</p>
      </Section>

      <Section title={q.human_review.required ? "Human Decision Required" : "Approve For Outreach"}>
        {q.human_review.required ? (
          <p className="text-sm text-slate-300 mb-4">{q.human_review.reason}</p>
        ) : (
          <p className="text-sm text-slate-400 mb-4">
            The agent didn&apos;t flag this for review, but every account still needs an explicit human decision before a
            prospecting brief can be generated.
          </p>
        )}
        {decision ? (
          <p className="text-sm text-emerald-400">Recorded: {decision.replace(/_/g, " ")}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {(["APPROVE", "SEND_BACK_FOR_RESEARCH", "NURTURE", "REJECT"] as const).map((d) => (
              <button
                key={d}
                disabled={recording}
                onClick={() => recordDecision(d)}
                className="rounded border border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-800 disabled:opacity-40"
              >
                {d.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
