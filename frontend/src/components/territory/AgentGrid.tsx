"use client";

import { AgentCard } from "./AgentCard";

interface LogEntry {
  message: string;
  timestamp: string;
  status?: "info" | "success" | "warning" | "error";
}

interface AgentGridProps {
  agentLogs: Record<number, LogEntry[]>;
  activeAgents: Set<number>;
}

const AGENT_COUNT = 10;

export function AgentGrid({ agentLogs, activeAgents }: AgentGridProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 h-full">
      {Array.from({ length: AGENT_COUNT }, (_, idx) => (
        <AgentCard
          key={idx}
          agentId={idx}
          logs={agentLogs[idx] || []}
          isActive={activeAgents.has(idx)}
          index={idx}
        />
      ))}
    </div>
  );
}
