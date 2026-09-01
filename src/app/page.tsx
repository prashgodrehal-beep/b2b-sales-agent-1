"use client";

import { useState, useRef, useEffect } from "react";
import type {
  AccountIntelligenceComplete,
  OpportunityQualificationComplete,
  ProspectingBriefComplete,
  RunLogEntry,
} from "@/lib/agents/shared/types";
import { ActivityTrace } from "@/components/ActivityTrace";
import { AccountIntelligenceBriefView } from "@/components/AccountIntelligenceBriefView";
import { QualificationView } from "@/components/QualificationView";
import { ProspectingBriefView } from "@/components/ProspectingBriefView";
import { describeQualificationLogEntry } from "@/lib/agents/qualification/step-labels";
import { describeProspectingLogEntry } from "@/lib/agents/prospecting/step-labels";

type Phase =
  | "idle"
  | "researching"
  | "research_error"
  | "research_done"
  | "qualifying"
  | "qualification_error"
  | "qualification_done"
  | "prospecting"
  | "prospecting_error"
  | "prospecting_done"
  | "prospecting_not_eligible";

export default function Home() {
  const [companyName, setCompanyName] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");

  const [researchLogs, setResearchLogs] = useState<RunLogEntry[]>([]);
  const [brief, setBrief] = useState<AccountIntelligenceComplete | null>(null);
  const [researchError, setResearchError] = useState<string | null>(null);

  const [qualificationLogs, setQualificationLogs] = useState<RunLogEntry[]>([]);
  const [qualification, setQualification] = useState<
    (OpportunityQualificationComplete & { qualification_id?: string }) | null
  >(null);
  const [qualificationError, setQualificationError] = useState<string | null>(null);

  const [prospectingLogs, setProspectingLogs] = useState<RunLogEntry[]>([]);
  const [prospectingBrief, setProspectingBrief] = useState<ProspectingBriefComplete | null>(null);
  const [prospectingError, setProspectingError] = useState<string | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const [loadingExisting, setLoadingExisting] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).has("account_id");
  });

  // Supports opening this page at /?account_id=<id> to view a previously
  // completed result (e.g. clicked from the batch table) instead of running
  // fresh research.
  useEffect(() => {
    const accountId = new URLSearchParams(window.location.search).get("account_id");
    if (!accountId) return;

    fetch(`/api/account-intelligence/${accountId}`)
      .then((res) => res.json())
      .then((data: { brief?: AccountIntelligenceComplete; qualification?: (OpportunityQualificationComplete & { qualification_id?: string }) | null; error?: string }) => {
        if (data.brief) {
          setCompanyName(data.brief.company_name);
          setBrief(data.brief);
          if (data.qualification) {
            setQualification(data.qualification);
            setPhase("qualification_done");
          } else {
            setPhase("research_done");
          }
        }
      })
      .finally(() => setLoadingExisting(false));
  }, []);

  function startResearch() {
    if (!companyName.trim() || phase === "researching") return;

    eventSourceRef.current?.close();
    setResearchLogs([]);
    setBrief(null);
    setResearchError(null);
    setQualificationLogs([]);
    setQualification(null);
    setQualificationError(null);
    setProspectingLogs([]);
    setProspectingBrief(null);
    setProspectingError(null);
    setPhase("researching");

    const params = new URLSearchParams({ company_name: companyName.trim() });
    if (companyWebsite.trim()) params.set("company_website", companyWebsite.trim());

    const es = new EventSource(`/api/account-intelligence/stream?${params.toString()}`);
    eventSourceRef.current = es;

    es.addEventListener("log", (e) => setResearchLogs((prev) => [...prev, JSON.parse(e.data) as RunLogEntry]));
    es.addEventListener("complete", (e) => {
      setBrief((JSON.parse(e.data) as { brief: AccountIntelligenceComplete }).brief);
      setPhase("research_done");
      es.close();
    });
    es.addEventListener("error", (e: Event) => {
      const me = e as MessageEvent;
      setResearchError(me.data ? (JSON.parse(me.data) as { message: string }).message : "Connection to the research agent was interrupted.");
      setPhase("research_error");
      es.close();
    });
  }

  function startQualification() {
    if (!brief || phase === "qualifying") return;

    eventSourceRef.current?.close();
    setQualificationLogs([]);
    setQualification(null);
    setQualificationError(null);
    setPhase("qualifying");

    const params = new URLSearchParams({ account_id: brief.account_id });
    const es = new EventSource(`/api/opportunity-qualification/stream?${params.toString()}`);
    eventSourceRef.current = es;

    es.addEventListener("log", (e) => setQualificationLogs((prev) => [...prev, JSON.parse(e.data) as RunLogEntry]));
    es.addEventListener("complete", (e) => {
      setQualification((JSON.parse(e.data) as { qualification: OpportunityQualificationComplete & { qualification_id?: string } }).qualification);
      setPhase("qualification_done");
      es.close();
    });
    es.addEventListener("error", (e: Event) => {
      const me = e as MessageEvent;
      setQualificationError(me.data ? (JSON.parse(me.data) as { message: string }).message : "Connection to the qualification agent was interrupted.");
      setPhase("qualification_error");
      es.close();
    });
  }

  function startProspecting() {
    if (!brief || phase === "prospecting") return;

    eventSourceRef.current?.close();
    setProspectingLogs([]);
    setProspectingBrief(null);
    setProspectingError(null);
    setPhase("prospecting");

    const params = new URLSearchParams({ account_id: brief.account_id });
    const es = new EventSource(`/api/prospecting/stream?${params.toString()}`);
    eventSourceRef.current = es;

    es.addEventListener("log", (e) => setProspectingLogs((prev) => [...prev, JSON.parse(e.data) as RunLogEntry]));
    es.addEventListener("complete", (e) => {
      setProspectingBrief((JSON.parse(e.data) as { brief: ProspectingBriefComplete }).brief);
      setPhase("prospecting_done");
      es.close();
    });
    es.addEventListener("error", (e: Event) => {
      const me = e as MessageEvent;
      const message = me.data ? (JSON.parse(me.data) as { message: string }).message : "Connection to the prospecting agent was interrupted.";
      setProspectingError(message);
      setPhase(message.toLowerCase().includes("not eligible") ? "prospecting_not_eligible" : "prospecting_error");
      es.close();
    });
  }

  function resetAll() {
    eventSourceRef.current?.close();
    setPhase("idle");
    setCompanyName("");
    setCompanyWebsite("");
  }

  const showResearch = phase !== "idle";
  const showQualification = ["qualifying", "qualification_error", "qualification_done", "prospecting", "prospecting_error", "prospecting_done", "prospecting_not_eligible"].includes(phase);
  const showProspecting = ["prospecting", "prospecting_error", "prospecting_done", "prospecting_not_eligible"].includes(phase);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-6 py-12 flex flex-col items-center">
      <div className="max-w-2xl w-full">
        <p className="text-xs uppercase tracking-widest text-slate-500 mb-2">GrowthAspire AI Sales Workforce</p>
        <h1 className="text-xl font-semibold mb-6">AI Account Intelligence Agent</h1>

        {phase === "idle" && !loadingExisting && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Company Name</label>
              <input
                className="w-full rounded bg-slate-900 border border-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-600"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Bharat Forge"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Company Website (optional)</label>
              <input
                className="w-full rounded bg-slate-900 border border-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-600"
                value={companyWebsite}
                onChange={(e) => setCompanyWebsite(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <button
              onClick={startResearch}
              disabled={!companyName.trim()}
              className="rounded bg-slate-100 text-slate-900 px-4 py-2 text-sm font-medium hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed"
            >
              START AI RESEARCH
            </button>
          </div>
        )}

        {showResearch && (
          <div>
            <p className="text-sm text-slate-400 mb-4">
              Researching <span className="text-slate-200">{companyName}</span>
            </p>
            <ActivityTrace logs={researchLogs} isRunning={phase === "researching"} />
            {phase === "research_error" && <p className="text-sm text-red-400 mt-4">{researchError}</p>}

            <button onClick={resetAll} className="mt-6 text-sm text-slate-400 hover:text-slate-200 underline">
              ← Research another account
            </button>

            {brief && phase !== "researching" && phase !== "research_error" && (
              <div className="mt-8">
                <AccountIntelligenceBriefView brief={brief} onSendToQualification={startQualification} />
              </div>
            )}

            {showQualification && (
              <div className="mt-8 border-t border-slate-800 pt-8">
                <p className="text-xs uppercase tracking-widest text-slate-500 mb-4">Opportunity Qualification Agent</p>
                <ActivityTrace logs={qualificationLogs} isRunning={phase === "qualifying"} describe={describeQualificationLogEntry} />
                {phase === "qualification_error" && <p className="text-sm text-red-400 mt-4">{qualificationError}</p>}
                {qualification && phase !== "qualifying" && phase !== "qualification_error" && (
                  <div className="mt-8">
                    <QualificationView qualification={qualification} onApproved={startProspecting} />
                  </div>
                )}
              </div>
            )}

            {showProspecting && (
              <div className="mt-8 border-t border-slate-800 pt-8">
                <p className="text-xs uppercase tracking-widest text-slate-500 mb-4">Prospecting Agent</p>
                <ActivityTrace logs={prospectingLogs} isRunning={phase === "prospecting"} describe={describeProspectingLogEntry} />
                {phase === "prospecting_not_eligible" && (
                  <p className="text-sm text-amber-400 mt-4">{prospectingError}</p>
                )}
                {phase === "prospecting_error" && <p className="text-sm text-red-400 mt-4">{prospectingError}</p>}
                {prospectingBrief && phase === "prospecting_done" && (
                  <div className="mt-8">
                    <ProspectingBriefView brief={prospectingBrief} />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
