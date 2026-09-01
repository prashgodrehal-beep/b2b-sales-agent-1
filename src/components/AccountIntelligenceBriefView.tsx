"use client";

import type { AccountIntelligenceComplete } from "@/lib/agents/shared/types";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-800 pt-6 mt-6 first:border-t-0 first:mt-0 first:pt-0">
      <h2 className="text-xs uppercase tracking-widest text-slate-500 mb-3">{title}</h2>
      {children}
    </section>
  );
}

function RelevanceBadge({ band }: { band: string }) {
  const color =
    band === "HIGH" ? "text-emerald-400" : band === "MEDIUM" ? "text-amber-400" : "text-slate-400";
  return <span className={color}>{band}</span>;
}

export function AccountIntelligenceBriefView({
  brief,
  onSendToQualification,
}: {
  brief: AccountIntelligenceComplete;
  onSendToQualification: () => void;
}) {
  const { company_snapshot: snap } = brief;

  return (
    <div className="max-w-2xl w-full text-slate-200">
      <h1 className="text-2xl font-semibold">{brief.company_name}</h1>
      <p className="text-slate-400 text-sm mt-1">
        {snap.industry} {snap.headquarters ? `| ${snap.headquarters}` : ""}
      </p>

      <div className="flex gap-8 mt-4">
        <div>
          <div className="text-2xl font-semibold">
            {brief.research_relevance.score}/100 <RelevanceBadge band={brief.research_relevance.band} />
          </div>
          <details className="text-xs text-slate-500 mt-1">
            <summary className="cursor-pointer hover:text-slate-300">Research Relevance — why?</summary>
            <ul className="mt-2 space-y-1 pl-3">
              <li>Company Fit: {brief.research_relevance.components.company_fit}/25</li>
              <li>Problem Relevance: {brief.research_relevance.components.problem_relevance}/25</li>
              <li>Trigger Strength: {brief.research_relevance.components.trigger_strength}/20</li>
              <li>Stakeholder Visibility: {brief.research_relevance.components.stakeholder_visibility}/15</li>
              <li>Evidence Quality: {brief.research_relevance.components.evidence_quality}/15</li>
            </ul>
          </details>
        </div>
        <div>
          <div className="text-2xl font-semibold">
            {brief.research_confidence.score}% <RelevanceBadge band={brief.research_confidence.band} />
          </div>
          <p className="text-xs text-slate-500 mt-1">Research Confidence</p>
        </div>
      </div>

      <Section title="Company Snapshot">
        <dl className="text-sm space-y-1">
          <div><dt className="inline text-slate-500">Size: </dt><dd className="inline">{snap.size}</dd></div>
          <div><dt className="inline text-slate-500">Locations: </dt><dd className="inline">{snap.locations.join(", ")}</dd></div>
          <div><dt className="inline text-slate-500">Products: </dt><dd className="inline">{snap.products.join(", ")}</dd></div>
          <div><dt className="inline text-slate-500">Markets: </dt><dd className="inline">{snap.markets.join(", ")}</dd></div>
          <div><dt className="inline text-slate-500">Capabilities: </dt><dd className="inline">{snap.capabilities.join(", ")}</dd></div>
        </dl>
      </Section>

      <Section title="What Appears To Be Happening">
        <ul className="space-y-3 text-sm">
          {brief.signals.map((s, i) => (
            <li key={i}>
              <p className="font-medium">
                {s.signal} <span className="text-xs text-slate-500">— {s.sales_relevance}</span>
              </p>
              <p className="text-slate-400">{s.evidence}</p>
              <p className="text-xs text-slate-600">{s.date} · {s.source}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Possible Opportunity Hypotheses">
        <ul className="space-y-3 text-sm">
          {brief.hypotheses.map((h, i) => (
            <li key={i}>
              <p className="font-medium">
                {h.hypothesis} <span className="text-xs text-slate-500">— {h.confidence}</span>
              </p>
              <details className="text-xs text-slate-500 mt-1">
                <summary className="cursor-pointer hover:text-slate-300">why?</summary>
                <div className="mt-1 space-y-1 pl-3">
                  <p><span className="text-slate-600">Evidence: </span>{h.evidence}</p>
                  <p><span className="text-slate-600">Interpretation: </span>{h.interpretation}</p>
                  <p><span className="text-slate-600">Assumption: </span>{h.assumption}</p>
                  <p><span className="text-slate-600">Validate by asking: </span>&ldquo;{h.validate_by_asking}&rdquo;</p>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Likely Buying Stakeholders">
        <ul className="space-y-2 text-sm">
          {brief.stakeholders.likely_personas.map((p, i) => (
            <li key={i}>
              <span className="font-medium">{p.role}</span>{" "}
              <span className="text-xs text-slate-500">— {p.relevance}</span>
              <p className="text-slate-400">{p.likely_concern}</p>
            </li>
          ))}
        </ul>
        {brief.stakeholders.verified_people.length > 0 && (
          <>
            <h3 className="text-xs uppercase tracking-widest text-slate-500 mt-4 mb-2">Verified People</h3>
            <ul className="space-y-1 text-sm">
              {brief.stakeholders.verified_people.map((p, i) => (
                <li key={i}>
                  {p.name} — {p.role}{" "}
                  <span className="text-xs text-slate-600">({p.source})</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>

      <Section title="Sales Conversation Angles">
        <ul className="list-disc list-inside text-sm space-y-1 text-slate-300">
          {brief.conversation_angles.map((a, i) => <li key={i}>{a}</li>)}
        </ul>
      </Section>

      <Section title="Questions Worth Asking">
        <ul className="list-disc list-inside text-sm space-y-1 text-slate-300">
          {brief.discovery_questions.map((q, i) => <li key={i}>{q}</li>)}
        </ul>
      </Section>

      <Section title="What We Still Don't Know">
        <ul className="list-disc list-inside text-sm space-y-1 text-slate-400">
          {brief.unknowns.map((u, i) => <li key={i}>{u}</li>)}
        </ul>
      </Section>

      <Section title="Recommended Next Action">
        <p className="text-sm text-slate-200">{brief.recommended_next_action}</p>
      </Section>

      <Section title="Sources">
        <ul className="text-xs text-slate-500 space-y-1 break-all">
          {brief.sources.map((s, i) => <li key={i}>{s}</li>)}
        </ul>
      </Section>

      <div className="mt-8 pb-4">
        <button
          onClick={onSendToQualification}
          className="rounded bg-slate-100 text-slate-900 px-4 py-2 text-sm font-medium hover:bg-white"
        >
          SEND TO QUALIFICATION AGENT →
        </button>
      </div>
    </div>
  );
}
