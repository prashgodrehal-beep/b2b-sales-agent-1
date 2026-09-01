"use client";

import type { ProspectingBriefComplete } from "@/lib/agents/shared/types";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-800 pt-6 mt-6">
      <h2 className="text-xs uppercase tracking-widest text-slate-500 mb-3">{title}</h2>
      {children}
    </section>
  );
}

const QUALITY_LABELS: Record<string, string> = {
  specific: "Specific",
  credible: "Credible",
  commercially_relevant: "Commercially relevant",
  respectful: "Respectful",
  leaves_room_for_validation: "Leaves room for validation",
};

export function ProspectingBriefView({ brief }: { brief: ProspectingBriefComplete }) {
  const alternates = brief.angle_candidates.filter((a) => a.angle_text !== brief.recommended_angle.angle_text);

  return (
    <div className="max-w-2xl w-full text-slate-200">
      <h1 className="text-2xl font-semibold">{brief.company_name}</h1>
      <p className="text-xs uppercase tracking-widest text-slate-500 mt-1">Prospecting Brief</p>

      <Section title={`Recommended Angle — ${brief.recommended_angle.angle_type.replace(/_/g, " ")}`}>
        <p className="text-sm text-slate-100 leading-relaxed">{brief.recommended_angle.angle_text}</p>
        <details className="text-xs text-slate-500 mt-3">
          <summary className="cursor-pointer hover:text-slate-300">Why this angle?</summary>
          <p className="mt-2 pl-3">{brief.why_this_angle}</p>
        </details>
        <div className="flex flex-wrap gap-2 mt-3">
          {Object.entries(brief.angle_quality_check).map(([key, passed]) => (
            <span
              key={key}
              className={`text-xs px-2 py-1 rounded border ${
                passed ? "border-emerald-800 text-emerald-400" : "border-red-800 text-red-400"
              }`}
            >
              {passed ? "✓" : "✗"} {QUALITY_LABELS[key] ?? key}
            </span>
          ))}
        </div>
      </Section>

      {alternates.length > 0 && (
        <Section title="Alternate Angles Considered">
          <div className="space-y-3 text-sm text-slate-400">
            {alternates.map((a, i) => (
              <div key={i}>
                <p className="text-xs text-slate-500 uppercase tracking-wide">{a.angle_type.replace(/_/g, " ")}</p>
                <p>{a.angle_text}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Who To Approach">
        <div className="space-y-3 text-sm">
          <div>
            <p className="font-medium">Primary — {brief.primary_persona.role}</p>
            <p className="text-slate-400">{brief.primary_persona.reason}</p>
          </div>
          {brief.secondary_persona && (
            <div>
              <p className="font-medium">Secondary — {brief.secondary_persona.role}</p>
              <p className="text-slate-400">{brief.secondary_persona.reason}</p>
            </div>
          )}
          {brief.commercial_persona && (
            <div>
              <p className="font-medium">Commercial — {brief.commercial_persona.role}</p>
              <p className="text-slate-400">{brief.commercial_persona.reason}</p>
            </div>
          )}
        </div>
      </Section>

      <Section title="Recommended Channel">
        <p className="text-sm">
          <span className="font-medium">{brief.recommended_channel.channel.replace(/_/g, " ")}</span>
          {" — "}
          <span className="text-slate-400">{brief.recommended_channel.reason}</span>
        </p>
      </Section>

      <Section title="Opening Question">
        <p className="text-sm text-slate-200 italic">&ldquo;{brief.opening_question}&rdquo;</p>
      </Section>

      <div className="mt-8 pb-4 text-xs text-slate-500">
        Confidence: {brief.confidence}% — reflects evidence strength behind this angle, not likelihood of a response.
      </div>
    </div>
  );
}
