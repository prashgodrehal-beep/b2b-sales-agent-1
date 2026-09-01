"use client";

import { useEffect, useState } from "react";
import type { ClientConfig } from "@/lib/agents/shared/types";

const EMPTY_CONFIG: ClientConfig = {
  client_id: "",
  client_name: "LeadSoc",
  what_we_sell: "",
  icp: {
    industry: "",
    revenue_band: "",
    geography: "",
    target_personas: [],
    relevant_problems: [],
    minimum_opportunity_size: "",
  },
  qualification_thresholds: { priority_qualified: 80, qualified: 65, nurture_investigate: 45, hold: 25, minimum_research_relevance_to_qualify: 0 },
  strategic_account_exceptions: [],
  branding: { logo_url: "", primary_color: "#0F172A" },
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm text-slate-400 mb-1">{label}</label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full rounded bg-slate-900 border border-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-600";

export default function SettingsPage() {
  const [config, setConfig] = useState<ClientConfig>(EMPTY_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/client-config?client_name=LeadSoc")
      .then((res) => res.json())
      .then((data) => {
        if (data.config) setConfig(data.config);
        else setLoadError(data.error ?? "Could not load client config.");
      })
      .catch(() => setLoadError("Could not load client config."))
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/client-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      setSaveMessage(res.ok ? "Saved." : data.error ?? "Failed to save.");
    } catch {
      setSaveMessage("Failed to save — check your connection.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 px-6 py-12 flex items-center justify-center">
        <p className="text-slate-400 text-sm">Loading...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-6 py-12 flex flex-col items-center">
      <div className="max-w-2xl w-full">
        <p className="text-xs uppercase tracking-widest text-slate-500 mb-2">GrowthAspire AI Sales Workforce</p>
        <h1 className="text-xl font-semibold mb-6">Client ICP & Qualification Policy — {config.client_name}</h1>

        {loadError && <p className="text-sm text-red-400 mb-4">{loadError}</p>}

        <div className="space-y-4">
          <Field label="What we sell">
            <textarea
              className={inputClass}
              rows={2}
              value={config.what_we_sell}
              onChange={(e) => setConfig({ ...config, what_we_sell: e.target.value })}
            />
          </Field>

          <Field label="Target industry">
            <input
              className={inputClass}
              value={config.icp.industry}
              onChange={(e) => setConfig({ ...config, icp: { ...config.icp, industry: e.target.value } })}
            />
          </Field>

          <Field label="Target geography">
            <input
              className={inputClass}
              value={config.icp.geography}
              onChange={(e) => setConfig({ ...config, icp: { ...config.icp, geography: e.target.value } })}
            />
          </Field>

          <Field label="Target revenue band">
            <input
              className={inputClass}
              value={config.icp.revenue_band}
              onChange={(e) => setConfig({ ...config, icp: { ...config.icp, revenue_band: e.target.value } })}
            />
          </Field>

          <Field label="Minimum opportunity size">
            <input
              className={inputClass}
              value={config.icp.minimum_opportunity_size}
              onChange={(e) => setConfig({ ...config, icp: { ...config.icp, minimum_opportunity_size: e.target.value } })}
            />
          </Field>

          <Field label="Target personas (comma-separated)">
            <input
              className={inputClass}
              value={config.icp.target_personas.join(", ")}
              onChange={(e) =>
                setConfig({
                  ...config,
                  icp: { ...config.icp, target_personas: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) },
                })
              }
            />
          </Field>

          <Field label="Relevant problems you solve (comma-separated)">
            <input
              className={inputClass}
              value={config.icp.relevant_problems.join(", ")}
              onChange={(e) =>
                setConfig({
                  ...config,
                  icp: { ...config.icp, relevant_problems: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) },
                })
              }
            />
          </Field>

          <Field label="Strategic account exceptions — always escalate to human review (comma-separated, optional)">
            <input
              className={inputClass}
              value={config.strategic_account_exceptions.join(", ")}
              onChange={(e) =>
                setConfig({
                  ...config,
                  strategic_account_exceptions: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                })
              }
            />
          </Field>

          <div>
            <p className="block text-sm text-slate-400 mb-2">Qualification score thresholds</p>
            <div className="grid grid-cols-2 gap-3">
              {(["priority_qualified", "qualified", "nurture_investigate", "hold"] as const).map((key) => (
                <Field key={key} label={key.replace(/_/g, " ")}>
                  <input
                    type="number"
                    className={inputClass}
                    value={config.qualification_thresholds[key]}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        qualification_thresholds: { ...config.qualification_thresholds, [key]: Number(e.target.value) },
                      })
                    }
                  />
                </Field>
              ))}
            </div>
          </div>

          <Field label="Minimum research relevance to run qualification (0-100)">
            <input
              type="number"
              className={inputClass}
              value={config.qualification_thresholds.minimum_research_relevance_to_qualify ?? 0}
              onChange={(e) =>
                setConfig({
                  ...config,
                  qualification_thresholds: {
                    ...config.qualification_thresholds,
                    minimum_research_relevance_to_qualify: Number(e.target.value),
                  },
                })
              }
            />
            <p className="text-xs text-slate-500 mt-1">
              In batch mode, accounts below this Account Intelligence relevance score skip qualification entirely (saves an API
              call on clearly poor-fit companies). Set to 0 to always qualify. Doesn&apos;t apply to single-account research.
            </p>
          </Field>

          <button
            onClick={save}
            disabled={saving}
            className="rounded bg-slate-100 text-slate-900 px-4 py-2 text-sm font-medium hover:bg-white disabled:opacity-40 mt-4"
          >
            {saving ? "Saving..." : "Save"}
          </button>
          {saveMessage && <p className="text-sm text-slate-400 mt-2">{saveMessage}</p>}
        </div>
      </div>
    </main>
  );
}
