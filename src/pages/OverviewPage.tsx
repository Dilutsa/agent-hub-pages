import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock,
  FolderKanban,
  Globe,
  RefreshCw,
} from 'lucide-react';
import type { DashboardSnapshot, RunSnapshot } from '../types/hub';
import { PriorityBadge, RunStatusBadge } from '../components/StatusBadge';

interface OverviewPageProps {
  snapshot: DashboardSnapshot;
  syncing: boolean;
  lastSyncedAt: string;
  onRefresh: () => void;
  onOpenRun: (runId: string) => void;
  onGoNewMission: () => void;
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  snapshot,
  syncing,
  lastSyncedAt,
  onRefresh,
  onOpenRun,
  onGoNewMission,
}) => {
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const filteredRuns = useMemo(() => {
    return snapshot.runs.filter((run) => {
      if (projectFilter !== 'all' && run.project !== projectFilter) return false;
      if (statusFilter === 'active') {
        return ['intake', 'planning', 'running', 'synthesizing', 'publishing'].includes(run.status);
      }
      if (statusFilter !== 'all' && run.status !== statusFilter) return false;
      return true;
    });
  }, [snapshot.runs, projectFilter, statusFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, RunSnapshot[]>();
    for (const run of filteredRuns) {
      const list = map.get(run.project) ?? [];
      list.push(run);
      map.set(run.project, list);
    }
    return Array.from(map.entries());
  }, [filteredRuns]);

  const projectNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of snapshot.projects) m.set(p.slug, p.name);
    return m;
  }, [snapshot.projects]);

  const summaryCards = [
    {
      label: '运行中',
      value: snapshot.summary.running,
      tone: 'border-sky-200 dark:border-sky-900 bg-white dark:bg-slate-900',
      numCls: 'text-sky-600 dark:text-sky-400',
      filterKey: 'active',
    },
    {
      label: '待我确认',
      value: snapshot.summary.awaiting_approval,
      tone:
        snapshot.summary.awaiting_approval > 0
          ? 'border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 ring-1 ring-amber-300/60'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900',
      numCls: snapshot.summary.awaiting_approval > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100',
      pulse: snapshot.summary.awaiting_approval > 0,
      filterKey: 'awaiting_approval',
    },
    {
      label: '异常转人工',
      value: snapshot.summary.escalated,
      tone:
        snapshot.summary.escalated > 0
          ? 'border-rose-300 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-950/30'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900',
      numCls: snapshot.summary.escalated > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100',
      filterKey: 'escalated',
    },
    {
      label: '已完成',
      value: snapshot.summary.completed,
      tone: 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900',
      numCls: 'text-emerald-600 dark:text-emerald-400',
      filterKey: 'completed',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            多项目任务总览
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            上次同步：{formatShortTime(lastSyncedAt || snapshot.generated_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            刷新
          </button>
          <button
            type="button"
            onClick={onGoNewMission}
            className="rounded-xl bg-slate-900 dark:bg-sky-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors"
          >
            + 发起新任务
          </button>
        </div>
      </div>

      {/* 4 张汇总卡 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === card.filterKey ? 'all' : card.filterKey))}
            className={`text-left rounded-2xl border p-4 shadow-card transition-all hover:border-sky-400/70 ${card.tone} ${
              statusFilter === card.filterKey ? 'ring-2 ring-sky-500/40' : ''
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{card.label}</span>
              {card.pulse && <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" />}
              {card.filterKey === 'escalated' && card.value > 0 && (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
              )}
            </div>
            <div className={`mt-2 text-2xl font-semibold tabular-nums ${card.numCls}`}>
              {card.value}
            </div>
          </button>
        ))}
      </div>

      {/* 筛选栏 */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          <option value="all">全部项目（{snapshot.projects.length}）</option>
          {snapshot.projects.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}（{p.slug}）
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          <option value="all">全部状态</option>
          <option value="active">运行中</option>
          <option value="awaiting_approval">待我确认</option>
          <option value="paused">已急停</option>
          <option value="escalated">异常转人工</option>
          <option value="completed">已完成</option>
        </select>
      </div>

      {/* 项目分组列表 */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/50 p-10 text-center">
          <FolderKanban className="w-8 h-8 mx-auto text-slate-400 mb-2" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">当前筛选条件下暂无任务批次</p>
          <p className="text-xs text-slate-500 mt-1">点击右上角「+ 发起新任务」投递第一个多 Agent 协同任务。</p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([slug, runs]) => {
            const isCollapsed = Boolean(collapsed[slug]);
            return (
              <section
                key={slug}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setCollapsed((prev) => ({ ...prev, [slug]: !prev[slug] }))}
                  className="w-full flex items-center justify-between px-4 py-3 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200/70 dark:border-slate-800 text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {projectNameMap.get(slug) || slug}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 hidden sm:inline">
                      {slug}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums shrink-0">{runs.length} 个批次</span>
                </button>

                {!isCollapsed && (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {runs.map((run) => {
                      const pct = run.progress.total > 0 ? Math.round((run.progress.done / run.progress.total) * 100) : 0;
                      const activeAgents = Array.from(new Set(run.nodes.map((n) => n.assignee).filter(Boolean)));
                      return (
                        <button
                          key={run.run_id}
                          type="button"
                          onClick={() => onOpenRun(run.run_id)}
                          className="w-full text-left p-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors flex flex-col sm:flex-row sm:items-center gap-3"
                        >
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <PriorityBadge priority={run.priority} />
                              <RunStatusBadge status={run.status} />
                              <span className="font-mono text-[11px] text-slate-400">#{run.epic_issue} · {run.run_id}</span>
                              {run.publish_web && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-cyan-600 dark:text-cyan-400">
                                  <Globe className="w-3 h-3" />
                                  自动建站
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {run.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {activeAgents.map((aid) => (
                                <span
                                  key={aid}
                                  className="rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:text-slate-300"
                                >
                                  {aid}
                                </span>
                              ))}
                              {activeAgents.length === 0 && (
                                <span className="text-[11px] text-slate-400">等待中枢拆解子任务</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-4 sm:w-44 shrink-0">
                            <div className="flex-1">
                              <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1 tabular-nums">
                                <span>进度</span>
                                <span>
                                  {run.progress.done}/{run.progress.total}
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    run.status === 'completed'
                                      ? 'bg-emerald-500'
                                      : run.status === 'escalated'
                                        ? 'bg-rose-500'
                                        : 'bg-sky-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
