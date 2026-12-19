import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  FolderArchive,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Sparkles,
} from 'lucide-react';
import type {
  AgentPreset,
  CreateMissionPayload,
  DashboardSnapshot,
  HubConfig,
  ManualQuotaOverride,
  NewAgentPayload,
  ReleaseAssetItem,
  RoutingConfig,
  RunSnapshot,
} from './types/hub';
import { DEFAULT_AGENT_PRESETS } from './lib/agent-presets';
import { clearHubConfig, loadHubConfig, saveHubConfig } from './lib/storage';
import { HubGitHubClient } from './lib/github-client';
import { MOCK_DELIVERIES, MOCK_MEMORIES, MOCK_RELEASES, MOCK_SNAPSHOT } from './lib/mock-data';
import { SetupModal } from './components/SetupModal';
import { OverviewPage } from './pages/OverviewPage';
import { NewMissionPage } from './pages/NewMissionPage';
import { RunDetailPage } from './pages/RunDetailPage';
import { ArtifactsPage } from './pages/ArtifactsPage';
import { FleetQuotaPage } from './pages/FleetQuotaPage';

type RouteState =
  | { page: 'overview' }
  | { page: 'new' }
  | { page: 'run'; runId: string }
  | { page: 'artifacts' }
  | { page: 'fleet' };

function parseHashRoute(): RouteState {
  const hash = window.location.hash.replace(/^#/, '') || '/overview';
  if (hash.startsWith('/run/')) {
    return { page: 'run', runId: decodeURIComponent(hash.slice('/run/'.length)) };
  }
  if (hash.startsWith('/new')) return { page: 'new' };
  if (hash.startsWith('/artifacts')) return { page: 'artifacts' };
  if (hash.startsWith('/fleet')) return { page: 'fleet' };
  return { page: 'overview' };
}

function navigateHash(path: string): void {
  window.location.hash = `#${path}`;
}

export const App: React.FC = () => {
  const [config, setConfig] = useState<HubConfig | null>(() => loadHubConfig());
  const [demoMode, setDemoMode] = useState(false);
  const [route, setRoute] = useState<RouteState>(() => parseHashRoute());

  const [snapshot, setSnapshot] = useState<DashboardSnapshot>(MOCK_SNAPSHOT);
  const [presets, setPresets] = useState<AgentPreset[]>(MOCK_SNAPSHOT.presets ?? DEFAULT_AGENT_PRESETS);
  const [demoMemories, setDemoMemories] = useState<Record<string, string>>(MOCK_MEMORIES);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(MOCK_SNAPSHOT.generated_at);
  const [missingRunPolling, setMissingRunPolling] = useState(false);

  const client = useMemo(() => (config ? new HubGitHubClient(config) : null), [config]);

  useEffect(() => {
    const onHash = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHash);
    if (!window.location.hash) navigateHash('/overview');
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const refreshSnapshot = useCallback(
    async (force = false): Promise<string | null> => {
      if (demoMode) {
        const ts = new Date().toISOString();
        setLastSyncedAt(ts);
        return ts;
      }
      if (!client) return null;
      setSyncing(true);
      setSyncError(null);
      try {
        const { snapshot: next } = await client.fetchDashboardSnapshot(force);
        setSnapshot(next);
        if (Array.isArray(next.presets) && next.presets.length > 0) {
          setPresets(next.presets);
        }
        setLastSyncedAt(new Date().toISOString());
        return next.generated_at;
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : '拉取控制台快照失败');
        return null;
      } finally {
        setSyncing(false);
      }
    },
    [client, demoMode],
  );

  useEffect(() => {
    if (config && !demoMode) {
      refreshSnapshot(true);
      if (client) {
        void client.fetchAgentPresets().then((list) => {
          if (list.length > 0) setPresets(list);
        });
      }
    }
  }, [config, client, demoMode, refreshSnapshot]);

  const handleSaveConfig = (next: HubConfig) => {
    saveHubConfig(next);
    setDemoMode(false);
    setConfig(next);
    navigateHash('/overview');
  };

  const handleLogout = () => {
    clearHubConfig();
    setConfig(null);
    setDemoMode(false);
    setSyncError(null);
  };

  const handleCreateMission = async (payload: CreateMissionPayload) => {
    if (demoMode || !client) {
      const runId = `demo-${Date.now().toString().slice(-4)}`;
      const nextRun: RunSnapshot = {
        run_id: runId,
        project: payload.projectSlug,
        title: payload.title,
        epic_issue: 120 + snapshot.runs.length,
        status: 'planning',
        priority: payload.priority,
        size_tier: payload.sizeTier,
        publish_web: payload.publishWeb,
        web_slug: payload.webSlug ?? null,
        published_url: null,
        final_delivery_path: `projects/${payload.projectSlug}/runs/${runId}/FINAL_DELIVERY.md`,
        progress: { done: 0, total: 0 },
        updated_at: new Date().toISOString(),
        nodes: [],
      };
      setSnapshot((prev) => {
        const hasProj = prev.projects.some((p) => p.slug === payload.projectSlug);
        const projects = hasProj
          ? prev.projects
          : [
              ...prev.projects,
              {
                slug: payload.projectSlug,
                name: payload.newProjectName || payload.projectSlug,
                description: payload.newProjectDescription || '演示模式新建项目',
                default_size_tier: payload.sizeTier,
                external_repo: null,
                created_at: new Date().toISOString(),
                run_count: 1,
                has_memory: false,
              },
            ];
        return {
          ...prev,
          generated_at: new Date().toISOString(),
          summary: { ...prev.summary, total_runs: prev.summary.total_runs + 1, running: prev.summary.running + 1 },
          projects,
          runs: [nextRun, ...prev.runs],
        };
      });
      return { issueNumber: nextRun.epic_issue, runId };
    }
    const res = await client.createMission(payload);
    await refreshSnapshot(true);
    return res;
  };

  const handleSendCommand = async (epicIssue: number, cmd: string) => {
    if (demoMode || !client) {
      setSnapshot((prev) => ({
        ...prev,
        generated_at: new Date().toISOString(),
        runs: prev.runs.map((r) => {
          if (r.epic_issue !== epicIssue) return r;
          if (cmd === '/approve') return { ...r, status: 'running' };
          if (cmd === '/pause') return { ...r, status: 'paused' };
          if (cmd === '/resume') return { ...r, status: 'running' };
          if (cmd === '/cancel') return { ...r, status: 'cancelled' };
          if (cmd.startsWith('/reassign ')) {
            const [, taskId, newAgent] = cmd.split(/\s+/);
            return {
              ...r,
              nodes: r.nodes.map((n) => (n.task_id === taskId ? { ...n, assignee: newAgent } : n)),
            };
          }
          return r;
        }),
      }));
      return;
    }
    await client.postRunCommand(epicIssue, cmd);
  };

  const handleOverrideQuota = async (agentId: string, level: ManualQuotaOverride) => {
    if (demoMode || !client) {
      setSnapshot((prev) => ({
        ...prev,
        agents: prev.agents.map((a) => {
          if (a.id !== agentId || !a.quota) return a;
          const nextHealth =
            level ?? (a.quota.used_points / Math.max(1, a.quota.budget_points) >= 0.75 ? 'yellow' : 'green');
          return {
            ...a,
            quota: {
              ...a.quota,
              manual_override: level,
              health: nextHealth,
              effective_health: nextHealth,
            },
          };
        }),
      }));
      return;
    }
    await client.overrideAgentQuota(agentId, level);
    // 乐观更新本地灯态并延迟拉取 Actions 同步后的最新快照
    setSnapshot((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => {
        if (a.id !== agentId || !a.quota) return a;
        const nextHealth =
          level ?? (a.quota.used_points / Math.max(1, a.quota.budget_points) >= 0.75 ? 'yellow' : 'green');
        return {
          ...a,
          quota: {
            ...a.quota,
            manual_override: level,
            health: nextHealth,
            effective_health: nextHealth,
            ...(level === 'green' ? { cooldown_until: null } : {}),
          },
        };
      }),
    }));
    window.setTimeout(() => {
      void refreshSnapshot(true);
    }, 12000);
  };

  const handleUpdateRouting = async (nextRouting: RoutingConfig) => {
    if (demoMode || !client) {
      setSnapshot((prev) => ({ ...prev, routing: nextRouting }));
      return;
    }
    await client.updateRoutingConfig(nextRouting);
    setSnapshot((prev) => ({ ...prev, routing: nextRouting }));
    window.setTimeout(() => {
      void refreshSnapshot(true);
    }, 12000);
  };

  const handleRequestPing = async (agentId: string) => {
    const now = new Date().toISOString();
    if (demoMode || !client) {
      setSnapshot((prev) => ({
        ...prev,
        agents: prev.agents.map((a) =>
          a.id === agentId
            ? {
                ...a,
                presence: 'online',
                last_seen_at: now,
                ping_deadline_at: null,
                quota: a.quota
                  ? { ...a.quota, presence: 'online', last_seen_at: now, ping_deadline_at: null, ping_requested_at: null }
                  : a.quota,
              }
            : a,
        ),
      }));
      return;
    }
    await client.requestAgentPing(agentId);
    setSnapshot((prev) => ({
      ...prev,
      agents: prev.agents.map((a) =>
        a.id === agentId && a.quota
          ? { ...a, quota: { ...a.quota, ping_requested_at: now } }
          : a,
      ),
    }));
    window.setTimeout(() => {
      void refreshSnapshot(true);
    }, 12000);
  };

  const handleRegisterAgent = async (payload: NewAgentPayload) => {
    const now = new Date().toISOString();
    const optimisticAgent = {
      id: payload.id,
      display_name: payload.display_name,
      platform: payload.platform,
      connector_type: payload.connector_type,
      delivery_mode: payload.delivery_mode,
      status: 'unverified' as const,
      require_onboarding_benchmark: payload.require_onboarding_benchmark,
      idle_ping_hours: payload.idle_ping_hours,
      roles: payload.roles,
      failover_to: payload.failover_to,
      cron_interval_min: payload.cron_interval_min,
      cron_offset_min: 0,
      quota_policy: {
        type: payload.quota_type || 'daily_credit',
        budget_points: payload.budget_points,
        reset_rule: payload.reset_rule,
      },
      ecosystems: payload.ecosystems,
      probation_stats: { completed: 0, first_pass: 0 },
      ratings: payload.ratings ?? {
        schema_score: 75,
        reasoning_score: 75,
        coding_score: 75,
        ecosystem_score: 75,
        reliability_score: 75,
      },
      presence: 'never_seen' as const,
      activated_at: null,
      last_seen_at: null,
      ping_deadline_at: null,
      heartbeat_issue: null,
      pending_count: 1,
      quota: {
        used_points: 0,
        budget_points: payload.budget_points,
        health: 'green' as const,
        effective_health: 'green' as const,
        manual_override: null,
        cooldown_until: null,
        consecutive_timeouts: 0,
        last_self_report: null,
        last_reset_at: now,
        next_reset_at: now,
        presence: 'never_seen' as const,
        activated_at: null,
        last_seen_at: null,
        last_ping_sent_at: null,
        ping_deadline_at: null,
        ping_requested_at: null,
        heartbeat_issue: null,
      },
    };
    if (demoMode || !client) {
      setSnapshot((prev) => ({
        ...prev,
        agents: [...prev.agents, optimisticAgent],
      }));
      return;
    }
    await client.registerNewAgent(payload);
    setSnapshot((prev) => ({
      ...prev,
      agents: prev.agents.some((a) => a.id === payload.id)
        ? prev.agents
        : [...prev.agents, optimisticAgent],
    }));
    window.setTimeout(() => {
      void refreshSnapshot(true);
    }, 12000);
  };

  const handleLoadMemory = useCallback(
    async (slug: string): Promise<string> => {
      if (demoMode || !client) return demoMemories[slug] ?? '';
      try {
        const res = await client.readTextFile(`projects/${slug}/PROJECT_MEMORY.md`);
        return res.content;
      } catch {
        return '';
      }
    },
    [client, demoMode, demoMemories],
  );

  const handleSaveMemory = async (slug: string, content: string) => {
    if (demoMode || !client) {
      setDemoMemories((prev) => ({ ...prev, [slug]: content }));
      return;
    }
    await client.saveProjectMemory(slug, content);
  };

  const handleLoadFinalDelivery = useCallback(
    async (run: RunSnapshot): Promise<string> => {
      if (demoMode || !client) {
        return MOCK_DELIVERIES[run.run_id] ?? `# ${run.title}\n\n尚未生成 \`FINAL_DELIVERY.md\`，请等待全部子任务过检后终审合卷。`;
      }
      try {
        const res = await client.readTextFile(run.final_delivery_path);
        return res.content;
      } catch {
        return `# ${run.title}\n\n当前尚未生成 \`FINAL_DELIVERY.md\`，批次完成终审合卷后会自动显示在这里。`;
      }
    },
    [client, demoMode],
  );

  const handleLoadReleases = useCallback(
    async (runId: string): Promise<ReleaseAssetItem[]> => {
      if (demoMode || !client) return MOCK_RELEASES[runId] ?? [];
      return client.listRunReleases(runId);
    },
    [client, demoMode],
  );

  const currentRun =
    route.page === 'run'
      ? snapshot.runs.find((r) => r.run_id === route.runId) ?? null
      : null;

  useEffect(() => {
    if (route.page !== 'run' || currentRun || demoMode || !client) {
      setMissingRunPolling(false);
      return;
    }
    let cancelled = false;
    setMissingRunPolling(true);
    const delays = [5000, 12000, 22000];
    const timers = delays.map((ms, idx) =>
      window.setTimeout(async () => {
        if (cancelled) return;
        await refreshSnapshot(true);
        if (!cancelled && idx === delays.length - 1) {
          setMissingRunPolling(false);
        }
      }, ms),
    );
    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [route, currentRun, demoMode, client, refreshSnapshot]);

  if (!config && !demoMode) {
    return (
      <SetupModal
        initialConfig={config}
        onSave={handleSaveConfig}
        onEnterDemo={() => {
          setDemoMode(true);
          navigateHash('/overview');
        }}
      />
    );
  }

  const navItems: Array<{ key: 'overview' | 'new' | 'artifacts' | 'fleet'; label: string; icon: React.ReactNode }> = [
    { key: 'overview', label: '任务总览', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'new', label: '发起任务', icon: <PlusCircle className="w-4 h-4" /> },
    { key: 'artifacts', label: '产出与记忆', icon: <FolderArchive className="w-4 h-4" /> },
    { key: 'fleet', label: '舰队与额度', icon: <Bot className="w-4 h-4" /> },
  ];

  const activeNav = route.page === 'run' ? 'overview' : route.page;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 桌面端左侧导航栏 */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-5 sticky top-0 h-screen">
        <div className="flex items-center gap-2.5 px-2 mb-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 dark:bg-sky-600 text-white">
            <Activity className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight leading-none">Agent Hub</div>
            <div className="text-[11px] text-slate-500 mt-1 truncate">
              {demoMode ? '演示预览模式' : `${config?.owner}/${config?.coreRepo}`}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => navigateHash(`/${item.key}`)}
              className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                activeNav === item.key
                  ? 'bg-slate-900 text-white dark:bg-sky-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/40 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          退出 / 清除本地凭据
        </button>
      </aside>

      {/* 主内容区域 */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 顶部轻量栏（手机端显示标题与退出按钮） */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur px-4 py-2.5 lg:px-8">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-sky-600 lg:hidden shrink-0" />
            <span className="text-sm font-semibold lg:hidden">Agent Hub</span>
            {demoMode && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/80 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                <Sparkles className="w-3 h-3" />
                当前为内置演示数据，操作不会写入真实仓库
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="lg:hidden inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">退出 / 清除本地凭据</span>
            <span className="sm:hidden">退出</span>
          </button>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-5 lg:px-8 lg:py-7 pb-24 lg:pb-10">
          {syncError && (
            <div className="mb-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {syncError}
            </div>
          )}

          {route.page === 'overview' && (
            <OverviewPage
              snapshot={snapshot}
              syncing={syncing}
              lastSyncedAt={lastSyncedAt}
              onRefresh={() => refreshSnapshot(true)}
              onOpenRun={(runId) => navigateHash(`/run/${encodeURIComponent(runId)}`)}
              onGoNewMission={() => navigateHash('/new')}
            />
          )}

          {route.page === 'new' && (
            <NewMissionPage
              projects={snapshot.projects}
              primaryOrchestrator={snapshot.routing?.primary_orchestrator ?? null}
              onSubmit={handleCreateMission}
              onCreated={(runId) => navigateHash(`/run/${encodeURIComponent(runId)}`)}
            />
          )}

          {route.page === 'run' && (
            currentRun ? (
              <RunDetailPage
                run={currentRun}
                agents={snapshot.agents}
                snapshotGeneratedAt={snapshot.generated_at}
                onBack={() => navigateHash('/overview')}
                onSendCommand={handleSendCommand}
                onRefreshSnapshot={() => refreshSnapshot(true)}
                onLoadFinalDelivery={handleLoadFinalDelivery}
                onLoadReleases={handleLoadReleases}
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500 space-y-3">
                <p>
                  {missingRunPolling
                    ? `正在等待中枢接单落盘（批次 ${route.runId}），自动刷新中…`
                    : `未在当前快照中找到批次 ${route.runId}（若刚提交，请等待 10~15 秒后刷新）。`}
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => refreshSnapshot(true)}
                    className="rounded-xl bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs text-white"
                  >
                    立即刷新快照
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateHash('/overview')}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs"
                  >
                    返回总览
                  </button>
                </div>
              </div>
            )
          )}

          {route.page === 'artifacts' && (
            <ArtifactsPage
              snapshot={snapshot}
              onLoadMemory={handleLoadMemory}
              onSaveMemory={handleSaveMemory}
              onOpenRun={(runId) => navigateHash(`/run/${encodeURIComponent(runId)}`)}
            />
          )}

          {route.page === 'fleet' && (
            <FleetQuotaPage
              agents={snapshot.agents}
              routing={snapshot.routing}
              presets={presets}
              repoFullName={config ? `${config.owner}/${config.coreRepo}` : 'demo-owner/agent-hub-core'}
              onOverrideQuota={handleOverrideQuota}
              onRegisterAgent={handleRegisterAgent}
              onUpdateRouting={handleUpdateRouting}
              onRequestPing={handleRequestPing}
            />
          )}
        </main>
      </div>

      {/* 手机竖屏底部导航栏 */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur pb-safe">
        <div className="grid grid-cols-4">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => navigateHash(`/${item.key}`)}
              className={`flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
                activeNav === item.key
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default App;
