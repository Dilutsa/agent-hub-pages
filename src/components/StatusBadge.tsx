import React from 'react';
import type { AgentStatus, NodeStatus, PriorityLevel, QuotaHealth, RunStatus } from '../types/hub';

const RUN_STATUS_META: Record<RunStatus, { label: string; cls: string; dot: string }> = {
  intake: { label: '接单中', cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800', dot: 'bg-sky-500' },
  planning: { label: '拆解中', cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800', dot: 'bg-sky-500 animate-pulse' },
  awaiting_approval: { label: '待我确认', cls: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700', dot: 'bg-amber-500 animate-pulse' },
  running: { label: '执行中', cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800', dot: 'bg-sky-500 animate-pulse' },
  paused: { label: '已急停', cls: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600', dot: 'bg-slate-400' },
  synthesizing: { label: '终审合卷', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800', dot: 'bg-indigo-500 animate-pulse' },
  publishing: { label: '建站上线中', cls: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800', dot: 'bg-cyan-500 animate-pulse' },
  completed: { label: '已完成', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800', dot: 'bg-emerald-500' },
  cancelled: { label: '已取消', cls: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800/70 dark:text-slate-400 dark:border-slate-700', dot: 'bg-slate-400' },
  escalated: { label: '转人工介入', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800', dot: 'bg-rose-500 animate-pulse' },
};

const NODE_STATUS_META: Record<NodeStatus, { label: string; cls: string; dot: string }> = {
  pending: { label: '待解锁', cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700', dot: 'bg-slate-400' },
  ready: { label: '已进箱', cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800', dot: 'bg-sky-400' },
  executing: { label: '执行中', cls: 'bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700', dot: 'bg-sky-500 animate-pulse' },
  ci_failed: { label: '待自修', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800', dot: 'bg-amber-500' },
  qa_pending: { label: '质检中', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800', dot: 'bg-indigo-500 animate-pulse' },
  rework: { label: '返工中', cls: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700', dot: 'bg-amber-500' },
  done: { label: '已通过', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800', dot: 'bg-emerald-500' },
  escalated: { label: '转人工', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800', dot: 'bg-rose-500' },
  cancelled: { label: '已取消', cls: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700', dot: 'bg-slate-400' },
};

const QUOTA_META: Record<QuotaHealth, { label: string; cls: string; dot: string }> = {
  green: { label: '充裕', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800', dot: 'bg-emerald-500' },
  yellow: { label: '偏紧', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800', dot: 'bg-amber-500' },
  red: { label: '枯竭', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800', dot: 'bg-rose-500' },
  cooldown: { label: '冷却中', cls: 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700', dot: 'bg-rose-500 animate-pulse' },
};

const PRIORITY_META: Record<PriorityLevel, string> = {
  P0: 'bg-rose-600 text-white',
  P1: 'bg-sky-600 text-white',
  P2: 'bg-slate-500 text-white',
};

const AGENT_STATUS_META: Record<AgentStatus, { label: string; cls: string }> = {
  active: { label: '已转正', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  probation: { label: '试用摸底中', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  paused: { label: '已休眠', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
};

export const RunStatusBadge: React.FC<{ status: RunStatus }> = ({ status }) => {
  const m = RUN_STATUS_META[status] ?? RUN_STATUS_META.intake;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${m.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
};

export const NodeStatusBadge: React.FC<{ status: NodeStatus }> = ({ status }) => {
  const m = NODE_STATUS_META[status] ?? NODE_STATUS_META.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${m.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
};

export const QuotaBadge: React.FC<{ health: QuotaHealth }> = ({ health }) => {
  const m = QUOTA_META[health] ?? QUOTA_META.green;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${m.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: PriorityLevel }> = ({ priority }) => (
  <span className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide ${PRIORITY_META[priority] ?? PRIORITY_META.P1}`}>
    {priority}
  </span>
);

export const AgentStatusChip: React.FC<{ status: AgentStatus }> = ({ status }) => {
  const m = AGENT_STATUS_META[status] ?? AGENT_STATUS_META.active;
  return <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${m.cls}`}>{m.label}</span>;
};

export function getNodeDotColor(status: NodeStatus): string {
  return NODE_STATUS_META[status]?.dot ?? 'bg-slate-400';
}

export function getNodeStatusLabel(status: NodeStatus): string {
  return NODE_STATUS_META[status]?.label ?? status;
}
