import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Clock, Cpu, Inbox, Plus, Route, Save, X } from 'lucide-react';
import type {
  AgentRecord,
  ManualQuotaOverride,
  NewAgentPayload,
  QuotaHealth,
  RoutingConfig,
} from '../types/hub';
import { AgentStatusChip, QuotaBadge } from '../components/StatusBadge';
import { AgentOnboardModal } from '../components/AgentOnboardModal';

interface FleetQuotaPageProps {
  agents: AgentRecord[];
  routing?: RoutingConfig;
  onOverrideQuota: (agentId: string, level: ManualQuotaOverride) => Promise<void>;
  onRegisterAgent: (payload: NewAgentPayload) => Promise<void>;
  onUpdateRouting: (routing: RoutingConfig) => Promise<void>;
}

const DEFAULT_ROUTING: RoutingConfig = {
  primary_orchestrator: 'gemini-1',
  backup_orchestrators: ['gemini-2', 'muse-1', 'muse-2'],
  default_qa: 'gemini-2',
  default_synthesizer: 'gemini-2',
  default_memory_curator: 'today-1',
};

const HEALTH_TEXT: Record<QuotaHealth, string> = {
  green: '充裕',
  yellow: '偏紧',
  red: '枯竭',
  cooldown: '冷却中',
};

const OVERRIDE_OPTIONS: Array<{ label: string; value: ManualQuotaOverride; activeCls: string }> = [
  { label: '自动', value: null, activeCls: 'bg-slate-900 text-white dark:bg-sky-600' },
  { label: '满血', value: 'green', activeCls: 'bg-emerald-600 text-white' },
  { label: '省电', value: 'yellow', activeCls: 'bg-amber-500 text-white' },
  { label: '休眠', value: 'red', activeCls: 'bg-rose-600 text-white' },
];

const RATING_LABELS: Array<{ key: keyof AgentRecord['ratings']; label: string }> = [
  { key: 'schema_score', label: '协议' },
  { key: 'reasoning_score', label: '推理' },
  { key: 'coding_score', label: '代码' },
  { key: 'ecosystem_score', label: '生态' },
  { key: 'reliability_score', label: '稳定' },
];

export const FleetQuotaPage: React.FC<FleetQuotaPageProps> = ({
  agents,
  routing,
  onOverrideQuota,
  onRegisterAgent,
  onUpdateRouting,
}) => {
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [routingDraft, setRoutingDraft] = useState<RoutingConfig>(routing ?? DEFAULT_ROUTING);
  const [routingSaving, setRoutingSaving] = useState(false);

  useEffect(() => {
    if (routing) {
      setRoutingDraft(routing);
    }
  }, [routing]);

  const formatAgentOption = (agent: AgentRecord) => {
    const h: QuotaHealth = agent.quota?.effective_health ?? agent.quota?.health ?? 'green';
    return `${agent.id} · ${agent.display_name}（${HEALTH_TEXT[h]}）`;
  };

  const handleSaveRouting = async () => {
    setRoutingSaving(true);
    setFeedback(null);
    const cleaned: RoutingConfig = {
      ...routingDraft,
      backup_orchestrators: routingDraft.backup_orchestrators.filter(
        (id) => id !== routingDraft.primary_orchestrator,
      ),
    };
    try {
      await onUpdateRouting(cleaned);
      setFeedback(`已热切换核心中枢为 ${cleaned.primary_orchestrator}（质检：${cleaned.default_qa}，合卷：${cleaned.default_synthesizer}），无需修改任何 Agent 定时 Prompt。`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '路由保存失败，请稍后重试。');
    } finally {
      setRoutingSaving(false);
    }
  };

  const moveBackup = (idx: number, dir: -1 | 1) => {
    setRoutingDraft((prev) => {
      const list = [...prev.backup_orchestrators];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, backup_orchestrators: list };
    });
  };

  const toggleBackupAgent = (agentId: string) => {
    setRoutingDraft((prev) => {
      if (agentId === prev.primary_orchestrator) return prev;
      const exists = prev.backup_orchestrators.includes(agentId);
      return {
        ...prev,
        backup_orchestrators: exists
          ? prev.backup_orchestrators.filter((id) => id !== agentId)
          : [...prev.backup_orchestrators, agentId],
      };
    });
  };

  const handleOverride = async (agentId: string, level: ManualQuotaOverride, label: string) => {
    setBusyId(agentId);
    setFeedback(null);
    try {
      await onOverrideQuota(agentId, level);
      setFeedback(`已将 ${agentId} 校准为「${label}」（携带 [pwa-action] 回写账本）。`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '校准失败，请稍后重试。');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Agent 舰队与免费额度
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            共 {agents.length} 名已登记成员 · 支持一键校准额度灯态并零代码接入新助手
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOnboardOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          接入新 Agent
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/50 px-3.5 py-2 text-xs text-sky-800 dark:text-sky-200">
          {feedback}
        </div>
      )}

      {/* 核心中枢与角色路由一键热切换卡片 */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400 shrink-0">
              <Route className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                核心中枢与角色路由
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                主中枢红灯/休眠时自动按热备顺位接管，且无需修改任何 Agent 定时 Prompt
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={routingSaving}
            onClick={handleSaveRouting}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 self-start sm:self-auto"
          >
            <Save className="w-3.5 h-3.5" />
            {routingSaving ? '正在保存…' : '保存路由切换'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              主中枢（规划 / Re-plan）
            </label>
            <select
              value={routingDraft.primary_orchestrator}
              onChange={(e) => {
                const nextPrimary = e.target.value;
                setRoutingDraft((prev) => ({
                  ...prev,
                  primary_orchestrator: nextPrimary,
                  backup_orchestrators: prev.backup_orchestrators.filter((id) => id !== nextPrimary),
                }));
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {formatAgentOption(a)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              默认质检官（QA）
            </label>
            <select
              value={routingDraft.default_qa}
              onChange={(e) => setRoutingDraft((prev) => ({ ...prev, default_qa: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {formatAgentOption(a)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              默认终审合卷官（Synthesizer）
            </label>
            <select
              value={routingDraft.default_synthesizer}
              onChange={(e) => setRoutingDraft((prev) => ({ ...prev, default_synthesizer: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {formatAgentOption(a)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
              项目记忆沉淀官（Memory）
            </label>
            <select
              value={routingDraft.default_memory_curator}
              onChange={(e) => setRoutingDraft((prev) => ({ ...prev, default_memory_curator: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {formatAgentOption(a)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
            热备中枢顺位（当前：{routingDraft.backup_orchestrators.join(' → ') || '未配置'}）
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {routingDraft.backup_orchestrators.map((id, idx) => (
              <div
                key={id}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 px-2 py-1 text-[11px] font-mono text-sky-800 dark:text-sky-200"
              >
                <span className="text-[10px] text-sky-500">#{idx + 1}</span>
                <span>{id}</span>
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveBackup(idx, -1)}
                  className="p-0.5 hover:text-sky-600 disabled:opacity-30"
                  aria-label="上移顺位"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === routingDraft.backup_orchestrators.length - 1}
                  onClick={() => moveBackup(idx, 1)}
                  className="p-0.5 hover:text-sky-600 disabled:opacity-30"
                  aria-label="下移顺位"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleBackupAgent(id)}
                  className="p-0.5 text-slate-400 hover:text-rose-500"
                  aria-label="移出热备"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400">添加热备：</span>
            {agents
              .filter(
                (a) =>
                  a.id !== routingDraft.primary_orchestrator &&
                  !routingDraft.backup_orchestrators.includes(a.id),
              )
              .map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleBackupAgent(a.id)}
                  className="rounded-md border border-dashed border-slate-300 dark:border-slate-700 px-2 py-0.5 font-mono text-[11px] text-slate-500 hover:border-sky-400 hover:text-sky-600"
                >
                  + {a.id}
                </button>
              ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {agents.map((agent) => {
          const used = agent.quota?.used_points ?? 0;
          const budget = agent.quota?.budget_points ?? agent.quota_policy.budget_points ?? 100;
          const pct = Math.min(100, Math.round((used / Math.max(1, budget)) * 100));
          const health: QuotaHealth =
            agent.quota?.effective_health ?? agent.quota?.health ?? 'green';
          const override = agent.quota?.manual_override ?? null;
          const barColor =
            health === 'red' || health === 'cooldown'
              ? 'bg-rose-500'
              : health === 'yellow'
                ? 'bg-amber-500'
                : 'bg-emerald-500';

          return (
            <article
              key={agent.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-card flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {agent.display_name}
                      </h2>
                      <AgentStatusChip status={agent.status} />
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <span className="font-mono">{agent.id}</span>
                      <span>·</span>
                      <span>{agent.platform}</span>
                    </div>
                  </div>
                  <QuotaBadge health={health} />
                </div>

                {/* 协议徽章 / 待办数 / 定时间隔 */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-600 dark:text-slate-300">
                    <Cpu className="w-3 h-3" />
                    {agent.connector_type === 'github_mcp' ? 'GitHub MCP' : '原生连接器'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-600 dark:text-slate-300 tabular-nums">
                    <Inbox className="w-3 h-3" />
                    待办 {agent.pending_count ?? 0}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-600 dark:text-slate-300 tabular-nums">
                    <Clock className="w-3 h-3" />
                    每 {agent.cron_interval_min}m
                  </span>
                </div>

                {/* 额度进度条 */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1 tabular-nums">
                    <span>额度消耗</span>
                    <span>
                      {used} / {budget}（{pct}%）
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>
                  {agent.quota?.last_self_report?.note && (
                    <p className="text-[11px] text-slate-400 mt-1 truncate" title={agent.quota.last_self_report.note}>
                      自报：{agent.quota.last_self_report.note}
                    </p>
                  )}
                </div>

                {/* 5 维能力评分条 */}
                <div className="space-y-1.5 pt-1">
                  {RATING_LABELS.map(({ key, label }) => {
                    const val = agent.ratings?.[key] ?? 0;
                    return (
                      <div key={key} className="flex items-center gap-2 text-[11px]">
                        <span className="w-7 text-slate-500 shrink-0">{label}</span>
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-sky-500"
                            style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                          />
                        </div>
                        <span className="w-7 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {val}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4 态一键校准按钮组 */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                  {OVERRIDE_OPTIONS.map((opt) => {
                    const isActive = override === opt.value;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        disabled={busyId === agent.id}
                        onClick={() => handleOverride(agent.id, opt.value, opt.label)}
                        className={`rounded-lg py-1.5 text-[11px] font-medium transition-colors disabled:opacity-60 ${
                          isActive
                            ? opt.activeCls
                            : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700/70'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {onboardOpen && (
        <AgentOnboardModal
          existingIds={agents.map((a) => a.id)}
          onClose={() => setOnboardOpen(false)}
          onSubmit={onRegisterAgent}
        />
      )}
    </div>
  );
};
