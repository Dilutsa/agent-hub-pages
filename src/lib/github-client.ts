import type {
  AgentPreset,
  AgentRecord,
  CreateMissionPayload,
  DashboardSnapshot,
  HubConfig,
  ManualQuotaOverride,
  NewAgentPayload,
  QuotaLedgerEntry,
  ReleaseAssetItem,
  RoutingConfig,
  TextFileResult,
} from '../types/hub';
import { DEFAULT_AGENT_PRESETS } from './agent-presets';
import { base64ToUtf8, utf8ToBase64 } from './base64';

interface ContentsApiResponse {
  content?: string;
  encoding?: string;
  sha: string;
  path: string;
}

interface EtagCacheEntry {
  etag: string;
  snapshot: DashboardSnapshot;
}

function encodeRepoPath(filePath: string): string {
  return filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function translateHttpError(status: number, detail: string): string {
  if (status === 401) return 'PAT 令牌无效或已过期，请检查授权设置。';
  if (status === 403) {
    if (/rate limit/i.test(detail)) return 'GitHub API 请求频率达上限，请稍后重试。';
    return '权限不足（HTTP 403），请确认 Fine-grained PAT 已勾选 Contents 与 Issues 读写权限。';
  }
  if (status === 404) return '未找到目标仓库或文件（HTTP 404），请核对 owner 与仓库名。';
  if (status === 409) return '文件版本冲突（HTTP 409），另一处刚刚更新了该配置，请重试。';
  if (status === 422) return `请求参数未被接受（HTTP 422）：${detail.slice(0, 120)}`;
  return `GitHub 接口请求失败（HTTP ${status}）：${detail.slice(0, 120)}`;
}

function makeRunId(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const tail = String(now.getUTCHours()).padStart(2, '0') + String(now.getUTCMinutes()).padStart(2, '0');
  const rand = String(Math.floor(Math.random() * 90 + 10));
  return `${y}${m}${d}-${tail}${rand}`;
}

export class HubGitHubClient {
  private readonly config: HubConfig;
  private snapshotCache: EtagCacheEntry | null = null;

  constructor(config: HubConfig) {
    this.config = config;
  }

  private get headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.config.pat}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
  }

  private repoUrl(pathname: string): string {
    return `https://api.github.com/repos/${encodeURIComponent(this.config.owner)}/${encodeURIComponent(this.config.coreRepo)}${pathname}`;
  }

  private async fetchJson<T>(url: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(url, {
      ...init,
      headers: {
        ...this.headers,
        ...(init.headers as Record<string, string> | undefined),
      },
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(translateHttpError(res.status, detail));
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  private async putFileWithRetry(
    filePath: string,
    mutate: (currentContent: string | null) => { nextContent: string; message: string },
    attempt = 1,
  ): Promise<void> {
    let sha: string | undefined;
    let currentContent: string | null = null;

    const getRes = await fetch(this.repoUrl(`/contents/${encodeRepoPath(filePath)}`), {
      headers: this.headers,
      cache: 'no-store',
    });
    if (getRes.ok) {
      const data = (await getRes.json()) as ContentsApiResponse;
      sha = data.sha;
      currentContent = data.content ? base64ToUtf8(data.content) : '';
    } else if (getRes.status !== 404) {
      const detail = await getRes.text().catch(() => '');
      throw new Error(translateHttpError(getRes.status, detail));
    }

    const { nextContent, message } = mutate(currentContent);
    const putRes = await fetch(this.repoUrl(`/contents/${encodeRepoPath(filePath)}`), {
      method: 'PUT',
      headers: {
        ...this.headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message,
        content: utf8ToBase64(nextContent),
        ...(sha ? { sha } : {}),
      }),
    });

    if (putRes.status === 409 && attempt === 1) {
      return this.putFileWithRetry(filePath, mutate, 2);
    }
    if (!putRes.ok) {
      const detail = await putRes.text().catch(() => '');
      throw new Error(translateHttpError(putRes.status, detail));
    }
  }

  /**
   * 1. 校验 PAT 有效性与仓库可访问性
   */
  async verifyConnection(): Promise<{ repoFullName: string; login: string }> {
    const repoInfo = await this.fetchJson<{ full_name: string }>(this.repoUrl(''));
    let login = this.config.owner;
    try {
      const userInfo = await this.fetchJson<{ login: string }>('https://api.github.com/user');
      if (userInfo?.login) login = userInfo.login;
    } catch {
      // 某些极简细粒度 PAT 未勾用户读取权限时保留 owner 作为显示名
    }
    return { repoFullName: repoInfo.full_name, login };
  }

  /**
   * 2. 拉取 dashboard-snapshot.json（携带 If-None-Match ETag 缓存，304 零额外额度损耗）
   */
  async fetchDashboardSnapshot(force = false): Promise<{ snapshot: DashboardSnapshot; fromCache: boolean }> {
    const extraHeaders: Record<string, string> = {};
    if (!force && this.snapshotCache?.etag) {
      extraHeaders['If-None-Match'] = this.snapshotCache.etag;
    }
    const res = await fetch(
      this.repoUrl('/contents/.orchestrator/dashboard-snapshot.json'),
      {
        headers: {
          ...this.headers,
          ...extraHeaders,
        },
        cache: 'no-store',
      },
    );

    if (res.status === 304 && this.snapshotCache) {
      return { snapshot: this.snapshotCache.snapshot, fromCache: true };
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(translateHttpError(res.status, detail));
    }
    const data = (await res.json()) as ContentsApiResponse;
    const text = base64ToUtf8(data.content ?? '');
    const snapshot = JSON.parse(text) as DashboardSnapshot;
    const etag = res.headers.get('ETag');
    if (etag) {
      this.snapshotCache = { etag, snapshot };
    }
    return { snapshot, fromCache: false };
  }

  /**
   * 3. 读取任意文本文件与 sha
   */
  async readTextFile(filePath: string): Promise<TextFileResult> {
    const data = await this.fetchJson<ContentsApiResponse>(
      this.repoUrl(`/contents/${encodeRepoPath(filePath)}`),
      { cache: 'no-store' },
    );
    return {
      path: data.path,
      content: base64ToUtf8(data.content ?? ''),
      sha: data.sha,
    };
  }

  /**
   * 4. 发起新任务（若为新项目先顺带更新 projects-registry.json，提交信息带 [pwa-action]）
   */
  async createMission(payload: CreateMissionPayload): Promise<{ issueNumber: number; runId: string }> {
    if (payload.newProjectName && payload.projectSlug) {
      await this.putFileWithRetry('registry/projects-registry.json', (raw) => {
        const doc = raw
          ? (JSON.parse(raw) as { schema_version: number; projects: Array<Record<string, unknown>> })
          : { schema_version: 1, projects: [] };
        if (!doc.projects.some((p) => p.slug === payload.projectSlug)) {
          doc.projects.push({
            slug: payload.projectSlug,
            name: payload.newProjectName,
            description: payload.newProjectDescription || '通过 PWA 控制台新建的项目空间',
            default_size_tier: payload.sizeTier,
            external_repo: null,
            created_at: new Date().toISOString(),
          });
        }
        return {
          nextContent: `${JSON.stringify(doc, null, 2)}\n`,
          message: `chore(projects): 新增项目 ${payload.projectSlug} [pwa-action]`,
        };
      });
    }

    const runId = makeRunId();
    const meta = {
      kind: 'epic',
      project: payload.projectSlug,
      run_id: runId,
      priority: payload.priority,
      size_tier: payload.sizeTier,
      publish_web: payload.publishWeb,
      ...(payload.publishWeb && payload.webSlug ? { web_slug: payload.webSlug } : {}),
      force_approval: payload.forceApproval,
    };
    const body = `${payload.description.trim()}\n\n---\n- 归属项目：\`${payload.projectSlug}\`\n- 优先级：\`${payload.priority}\` | 规模档位：\`${payload.sizeTier}\`\n- 自动发布静态网站：${payload.publishWeb ? `是（\`${payload.webSlug || runId}\`）` : '否'}\n- 需人工批准后开跑：${payload.forceApproval ? '是' : '否'}\n\n<!-- ORCH_META:${JSON.stringify(meta)} -->`;

    const created = await this.fetchJson<{ number: number }>(this.repoUrl('/issues'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: `[任务] ${payload.title.trim()}`,
        body,
        labels: ['type:epic', `proj:${payload.projectSlug}`],
      }),
    });

    return { issueNumber: created.number, runId };
  }

  /**
   * 5. 向 Epic Issue 发送控制指令评论
   */
  async postRunCommand(epicIssue: number, command: string): Promise<void> {
    await this.fetchJson(this.repoUrl(`/issues/${epicIssue}/comments`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: command.trim() }),
    });
  }

  /**
   * 6. 一键校准 Agent 免费额度灯态（带 [pwa-action] 通过守门哨兵，409 自动重试 1 次）
   */
  async overrideAgentQuota(agentId: string, level: ManualQuotaOverride): Promise<void> {
    await this.putFileWithRetry('.orchestrator/quota-ledger.json', (raw) => {
      const ledger = raw
        ? (JSON.parse(raw) as { schema_version: number; updated_at: string; entries: Record<string, QuotaLedgerEntry> })
        : { schema_version: 1, updated_at: new Date().toISOString(), entries: {} };
      const now = new Date().toISOString();
      const entry = ledger.entries[agentId] ?? {
        used_points: 0,
        budget_points: 100,
        health: 'green',
        manual_override: null,
        cooldown_until: null,
        consecutive_timeouts: 0,
        last_self_report: null,
        last_reset_at: now,
        next_reset_at: now,
      };
      entry.manual_override = level;
      if (level !== null) {
        entry.health = level;
        if (level === 'green') {
          entry.cooldown_until = null;
        }
      } else {
        const ratio = entry.used_points / Math.max(1, entry.budget_points);
        entry.health = ratio >= 0.95 ? 'red' : ratio >= 0.75 ? 'yellow' : 'green';
      }
      ledger.entries[agentId] = entry;
      ledger.updated_at = now;
      return {
        nextContent: `${JSON.stringify(ledger, null, 2)}\n`,
        message: `chore(quota): 手动校准 ${agentId} 灯态为 ${level ?? 'auto'} [pwa-action]`,
      };
    });
  }

  /**
   * 7. 零代码接入新 Agent（默认 status: unverified，带 [pwa-action] 触发 04 下发 activate 握手单）
   */
  async registerNewAgent(agentConfig: NewAgentPayload): Promise<void> {
    await this.putFileWithRetry('registry/agents-registry.json', (raw) => {
      const registry = raw
        ? (JSON.parse(raw) as { schema_version: number; routing?: RoutingConfig; agents: AgentRecord[] })
        : { schema_version: 1, agents: [] };
      const cleanId = agentConfig.id.trim().toLowerCase();
      if (registry.agents.some((a) => a.id === cleanId)) {
        throw new Error(`Agent ID「${cleanId}」已存在，请换一个唯一标识。`);
      }
      registry.agents.push({
        id: cleanId,
        display_name: agentConfig.display_name.trim(),
        platform: agentConfig.platform.trim(),
        connector_type: agentConfig.connector_type,
        delivery_mode: agentConfig.delivery_mode,
        status: 'unverified',
        require_onboarding_benchmark: Boolean(agentConfig.require_onboarding_benchmark),
        idle_ping_hours: Math.max(1, Number(agentConfig.idle_ping_hours) || 24),
        roles: agentConfig.roles.length > 0 ? agentConfig.roles : ['worker'],
        failover_to: agentConfig.failover_to ?? [],
        cron_interval_min: Number(agentConfig.cron_interval_min) || 30,
        cron_offset_min: 0,
        quota_policy: {
          type: agentConfig.quota_type || 'daily_credit',
          budget_points: Number(agentConfig.budget_points) || 30,
          reset_rule: agentConfig.reset_rule,
        },
        ecosystems: agentConfig.ecosystems.length > 0 ? agentConfig.ecosystems : ['general'],
        probation_stats: { completed: 0, first_pass: 0 },
        ratings: agentConfig.ratings ?? {
          schema_score: 75,
          reasoning_score: 75,
          coding_score: 75,
          ecosystem_score: 75,
          reliability_score: 75,
        },
      });
      return {
        nextContent: `${JSON.stringify(registry, null, 2)}\n`,
        message: `feat(registry): 接入待激活 Agent ${cleanId} [pwa-action]`,
      };
    });
  }

  /**
   * 7.5 拉取纯预设模板库（失败或 404 时回退前端内置常量）
   */
  async fetchAgentPresets(): Promise<AgentPreset[]> {
    try {
      const file = await this.readTextFile('registry/agent-presets.json');
      const parsed = JSON.parse(file.content) as { presets?: AgentPreset[] };
      if (Array.isArray(parsed?.presets) && parsed.presets.length > 0) {
        return parsed.presets;
      }
      return DEFAULT_AGENT_PRESETS;
    } catch {
      return DEFAULT_AGENT_PRESETS;
    }
  }

  /**
   * 7.6 发起手动测活 Ping（写入 ping_requested_at，由 push 守门哨兵投递极简探针）
   */
  async requestAgentPing(agentId: string): Promise<void> {
    await this.putFileWithRetry('.orchestrator/quota-ledger.json', (raw) => {
      const ledger = raw
        ? (JSON.parse(raw) as { schema_version: number; updated_at: string; entries: Record<string, QuotaLedgerEntry> })
        : { schema_version: 1, updated_at: new Date().toISOString(), entries: {} };
      const now = new Date().toISOString();
      const entry = ledger.entries[agentId] ?? {
        used_points: 0,
        budget_points: 100,
        health: 'green',
        manual_override: null,
        cooldown_until: null,
        consecutive_timeouts: 0,
        last_self_report: null,
        last_reset_at: now,
        next_reset_at: now,
        presence: 'never_seen',
        activated_at: null,
        last_seen_at: null,
        last_ping_sent_at: null,
        ping_deadline_at: null,
        ping_requested_at: null,
        heartbeat_issue: null,
      };
      entry.ping_requested_at = now;
      ledger.entries[agentId] = entry;
      ledger.updated_at = now;
      return {
        nextContent: `${JSON.stringify(ledger, null, 2)}\n`,
        message: `chore(ops): 请求测活探针 ${agentId} [pwa-action]`,
      };
    });
  }

  /**
   * 8. 保存项目专属长期记忆 PROJECT_MEMORY.md（带 [pwa-action]）
   */
  async saveProjectMemory(projectSlug: string, content: string): Promise<void> {
    await this.putFileWithRetry(`projects/${projectSlug}/PROJECT_MEMORY.md`, () => ({
      nextContent: content,
      message: `docs(memory): 更新 ${projectSlug} 项目记忆 [pwa-action]`,
    }));
  }

  /**
   * 8.5 动态热切换核心中枢与角色路由配置（带 [pwa-action]，409 自动重试 1 次）
   */
  async updateRoutingConfig(routing: RoutingConfig): Promise<void> {
    await this.putFileWithRetry('registry/agents-registry.json', (raw) => {
      const registry = raw
        ? (JSON.parse(raw) as { schema_version: number; routing?: RoutingConfig; agents: AgentRecord[] })
        : { schema_version: 1, agents: [] };
      const cleanedBackups = Array.from(
        new Set(routing.backup_orchestrators.filter((id) => id && id !== routing.primary_orchestrator)),
      );
      registry.routing = {
        primary_orchestrator: routing.primary_orchestrator,
        backup_orchestrators: cleanedBackups,
        default_qa: routing.default_qa,
        default_synthesizer: routing.default_synthesizer,
        default_memory_curator: routing.default_memory_curator,
      };
      return {
        nextContent: `${JSON.stringify(registry, null, 2)}\n`,
        message: `chore(routing): 切换核心中枢为 ${routing.primary_orchestrator ?? 'none'} [pwa-action]`,
      };
    });
  }

  /**
   * 9. 获取指定批次挂载在 GitHub Releases 上的大文件清单（404 视为空列表）
   */
  async listRunReleases(runId: string): Promise<ReleaseAssetItem[]> {
    const res = await fetch(
      this.repoUrl(`/releases/tags/run-${encodeURIComponent(runId)}`),
      { headers: this.headers },
    );
    if (res.status === 404) return [];
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(translateHttpError(res.status, detail));
    }
    const release = (await res.json()) as {
      assets?: Array<{
        id: number;
        name: string;
        size: number;
        browser_download_url: string;
        content_type: string;
      }>;
    };
    return (release.assets ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      size: a.size,
      download_url: a.browser_download_url,
      content_type: a.content_type,
    }));
  }
}
