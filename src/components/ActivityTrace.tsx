"use client";

import type { RunLogEntry } from "@/lib/agents/shared/types";
import { describeLogEntry } from "@/lib/agents/account-intelligence/step-labels";
import type { DisplayStep } from "@/lib/agents/account-intelligence/step-labels";

interface ActivityTraceProps {
  logs: RunLogEntry[];
  isRunning: boolean;
  describe?: (entry: RunLogEntry) => DisplayStep | null; // defaults to Agent #1's mapper
}

export function ActivityTrace({ logs, isRunning, describe = describeLogEntry }: ActivityTraceProps) {
  const steps = logs.map(describe).filter((s): s is NonNullable<typeof s> => s !== null);

  return (
    <div className="space-y-2 font-mono text-sm">
      {steps.map((step, i) => (
        <div
          key={i}
          className={
            step.tone === "error"
              ? "text-red-400"
              : step.tone === "warning"
              ? "text-amber-400"
              : "text-slate-300"
          }
        >
          <span className="mr-2 text-slate-500">✓</span>
          {step.label}
        </div>
      ))}
      {isRunning && (
        <div className="text-slate-500 animate-pulse">
          <span className="mr-2">◉</span>
          Working...
        </div>
      )}
    </div>
  );
}
