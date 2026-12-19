import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Sparkles, X } from 'lucide-react';
import type { AgentPreset, AgentRatings, NewAgentPayload } from '../types/hub';
import { buildAgentSetupPrompt, DEFAULT_AGENT_PRESETS, suggestAgentId } from '../lib/agent-presets';

interface AgentOnboardModalProps {
  existingIds: string[];
  presets?: AgentPreset[];
  repoFullName: string;
  onClose: () => void;
  onSubmit: (payload: NewAgentPayload) => Promise<void>;
}

interface AgentPromptModalProps {
  agentId: string;
  displayName: string;
  connectorType: 'native_connector' | 'github_mcp';
  repoFullName: string;
  onClose: () => void;
}

const PromptCopyBox: React.FC<{ prompt: string }> = ({ prompt }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = prompt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          专属定时唤醒 Prompt（角色解耦全能模板）
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
            copied
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500'
          }`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? '已复制到剪贴板' : '一键复制'}
        </button>
      </div>
      <pre className="whitespace-pre-wrap break-words rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-[11px] leading-relaxed font-mono text-slate-800 dark:text-slate-200 max-h-64 overflow-y-auto">
        {prompt}
      </pre>
    </div>
  );
};

export const AgentPromptModal: React.FC<AgentPromptModalProps> = ({
  agentId,
  displayName,
  connectorType,
  repoFullName,
  onClose,
}) => {
  const prompt = useMemo(
    () => buildAgentSetupPrompt({ agentId, connectorType, repoFullName }),
    [agentId, connectorType, repoFullName],
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              接入 Prompt · {displayName}（<code className="font-mono text-sky-600 dark:text-sky-400">{agentId}</code>）
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              协议类型：{connectorType === 'github_mcp' ? 'GitHub MCP（禁授 Workflows 写权限、禁直推 main）' : '原生连接器（空箱秒退省额度）'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="关闭弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <PromptCopyBox prompt={prompt} />

        <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 px-3.5 py-2.5 text-xs text-sky-800 dark:text-sky-200">
          复制粘贴进对应软件的定时任务并运行 1 次即可完成握手激活；以后在控制台切换中枢或质检角色无需修改此 Prompt。
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-sky-500"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
};

export const AgentOnboardModal: React.FC<AgentOnboardModalProps> = ({
  existingIds,
  presets,
  repoFullName,
  onClose,
  onSubmit,
}) => {
  const effectivePresets = presets && presets.length > 0 ? presets : DEFAULT_AGENT_PRESETS;
  const firstPreset = effectivePresets[0];

  const [step, setStep] = useState<'form' | 'guide'>('form');
  const [selectedPresetId, setSelectedPresetId] = useState(firstPreset.preset_id);
  const [id, setId] = useState(() => suggestAgentId(firstPreset.suggested_id_prefix, existingIds));
  const [displayName, setDisplayName] = useState(firstPreset.default_display_name);
  const [platform, setPlatform] = useState(firstPreset.platform);
  const [connectorType, setConnectorType] = useState<'native_connector' | 'github_mcp'>(firstPreset.connector_type);
  const [deliveryMode, setDeliveryMode] = useState<'comment_only' | 'pr_capable'>(firstPreset.delivery_mode);
  const [ecosystemsRaw, setEcosystemsRaw] = useState(firstPreset.ecosystems.join(', '));
  const [rolesRaw, setRolesRaw] = useState(firstPreset.roles.join(', '));
  const [cronInterval, setCronInterval] = useState(firstPreset.cron_interval_min);
  const [budgetPoints, setBudgetPoints] = useState(firstPreset.quota_policy.budget_points);
  const [quotaType, setQuotaType] = useState(firstPreset.quota_policy.type);
  const [resetRule, setResetRule] = useState<'daily_00' | 'weekly_mon_00' | 'monthly_01'>(firstPreset.quota_policy.reset_rule);
  const [idlePingHours, setIdlePingHours] = useState(firstPreset.idle_ping_hours ?? 24);
  const [ratings, setRatings] = useState<AgentRatings>(firstPreset.ratings);
  const [requireBenchmark, setRequireBenchmark] = useState(false);

  const [registeredInfo, setRegisteredInfo] = useState<{
    id: string;
    connectorType: 'native_connector' | 'github_mcp';
    requireBenchmark: boolean;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const p = effectivePresets.find((x) => x.preset_id === presetId);
    if (!p) return;
    setId(suggestAgentId(p.suggested_id_prefix, existingIds));
    setDisplayName(p.default_display_name);
    setPlatform(p.platform);
    setConnectorType(p.connector_type);
    setDeliveryMode(p.delivery_mode);
    setEcosystemsRaw(p.ecosystems.join(', '));
    setRolesRaw(p.roles.join(', '));
    setCronInterval(p.cron_interval_min);
    setBudgetPoints(p.quota_policy.budget_points);
    setQuotaType(p.quota_policy.type);
    setResetRule(p.quota_policy.reset_rule);
    setIdlePingHours(p.idle_ping_hours ?? 24);
    setRatings(p.ratings);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanId = id.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,32}$/.test(cleanId)) {
      setError('Agent ID 仅允许小写字母、数字和连字符（长度 2~33 位）。');
      return;
    }
    if (existingIds.includes(cleanId)) {
      setError(`Agent ID「${cleanId}」已被占用，请更换。`);
      return;
    }
    if (!displayName.trim() || !platform.trim()) {
      setError('请填写显示名称和所属平台。');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        id: cleanId,
        display_name: displayName.trim(),
        platform: platform.trim(),
        connector_type: connectorType,
        delivery_mode: deliveryMode,
        require_onboarding_benchmark: requireBenchmark,
        idle_ping_hours: Math.max(1, Number(idlePingHours) || 24),
        roles: rolesRaw.split(',').map((s) => s.trim()).filter(Boolean),
        ecosystems: ecosystemsRaw.split(',').map((s) => s.trim()).filter(Boolean),
        failover_to: [],
        cron_interval_min: Math.max(5, Number(cronInterval) || 30),
        budget_points: Math.max(5, Number(budgetPoints) || 30),
        quota_type: quotaType,
        reset_rule: resetRule,
        ratings,
      });
      setRegisteredInfo({
        id: cleanId,
        connectorType,
        requireBenchmark,
      });
      setStep('guide');
    } catch (err) {
      setError(err instanceof Error ? err.message : '注册失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPreset = effectivePresets.find((x) => x.preset_id === selectedPresetId);

  if (step === 'guide' && registeredInfo) {
    const generatedPrompt = buildAgentSetupPrompt({
      agentId: registeredInfo.id,
      connectorType: registeredInfo.connectorType,
      repoFullName,
    });
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
        <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  已登记待激活 · <code className="font-mono text-sky-600 dark:text-sky-400">{registeredInfo.id}</code>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  系统正在创建专属握手 Issue 并下发 <code>activate</code> 待办（约 10~15 秒落盘）
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="关闭弹窗"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <PromptCopyBox prompt={generatedPrompt} />

          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 space-y-1">
            <p className="font-medium">下一步（只需 1 步）：</p>
            <p>
              复制粘贴进对应软件运行 1 次完成握手，状态变绿即可接单。
              {registeredInfo.requireBenchmark
                ? '（已勾选 5 维摸底，握手通过后将自动下发 B1~B5 考卷再转正）'
                : '（未勾选摸底，握手通过后将直接升级为「已激活」）'}
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-sky-500"
            >
              我已复制，返回舰队
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">接入新 Agent（动态注册）</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">注册后默认设为「待激活」，完成真实握手回执后才会接单</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="关闭弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          {/* 平台预设模板 */}
          <div className="rounded-xl border border-sky-200/80 dark:border-sky-900 bg-sky-50/50 dark:bg-sky-950/30 p-3 space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium text-sky-800 dark:text-sky-300">
              <Sparkles className="w-3.5 h-3.5" />
              选择平台预设模板（一键套用推荐参数，可自由修改）
            </label>
            <select
              value={selectedPresetId}
              onChange={(e) => handleSelectPreset(e.target.value)}
              className="w-full rounded-lg border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            >
              {effectivePresets.map((p) => (
                <option key={p.preset_id} value={p.preset_id}>
                  {p.label}
                </option>
              ))}
            </select>
            {selectedPreset && (
              <p className="text-[11px] text-sky-700/80 dark:text-sky-300/80">{selectedPreset.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">唯一 ID</label>
              <input
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="例如：gemini-1 或 claude-1"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">显示名称</label>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="例如：Gemini 主中枢"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">所属平台</label>
            <input
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              placeholder="例如：Gemini Agent"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">接入协议</label>
              <select
                value={connectorType}
                onChange={(e) => setConnectorType(e.target.value as 'native_connector' | 'github_mcp')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="native_connector">原生连接器</option>
                <option value="github_mcp">GitHub MCP</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">交付通道</label>
              <select
                value={deliveryMode}
                onChange={(e) => setDeliveryMode(e.target.value as 'comment_only' | 'pr_capable')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="comment_only">仅评论（45k 字内）</option>
                <option value="pr_capable">支持 PR（多文件代码）</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">专长生态（逗号分隔）</label>
              <input
                value={ecosystemsRaw}
                onChange={(e) => setEcosystemsRaw(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">角色（逗号分隔）</label>
              <input
                value={rolesRaw}
                onChange={(e) => setRolesRaw(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">定时间隔(分)</label>
              <input
                type="number"
                min={5}
                max={1440}
                value={cronInterval}
                onChange={(e) => setCronInterval(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">空闲探针(时)</label>
              <input
                type="number"
                min={1}
                max={168}
                value={idlePingHours}
                onChange={(e) => setIdlePingHours(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">预算点数</label>
              <input
                type="number"
                min={5}
                max={1000}
                value={budgetPoints}
                onChange={(e) => setBudgetPoints(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">重置周期</label>
              <select
                value={resetRule}
                onChange={(e) => setResetRule(e.target.value as 'daily_00' | 'weekly_mon_00' | 'monthly_01')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs"
              >
                <option value="daily_00">每日 0 点</option>
                <option value="weekly_mon_00">每周一 0 点</option>
                <option value="monthly_01">每月 1 日</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={requireBenchmark}
              onChange={(e) => setRequireBenchmark(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              激活后先跑 5 维摸底评测再转正（不勾选则握手通过即直接启用）
            </span>
          </label>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60"
            >
              {submitting ? '正在登记注册…' : '登记并生成激活 Prompt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
