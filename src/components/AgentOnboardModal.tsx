import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { NewAgentPayload } from '../types/hub';

interface AgentOnboardModalProps {
  existingIds: string[];
  onClose: () => void;
  onSubmit: (payload: NewAgentPayload) => Promise<void>;
}

export const AgentOnboardModal: React.FC<AgentOnboardModalProps> = ({
  existingIds,
  onClose,
  onSubmit,
}) => {
  const [id, setId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [platform, setPlatform] = useState('');
  const [connectorType, setConnectorType] = useState<'native_connector' | 'github_mcp'>('native_connector');
  const [deliveryMode, setDeliveryMode] = useState<'comment_only' | 'pr_capable'>('comment_only');
  const [ecosystemsRaw, setEcosystemsRaw] = useState('general, copywriting');
  const [rolesRaw, setRolesRaw] = useState('worker');
  const [cronInterval, setCronInterval] = useState(30);
  const [budgetPoints, setBudgetPoints] = useState(30);
  const [resetRule, setResetRule] = useState<'daily_00' | 'weekly_mon_00' | 'monthly_01'>('daily_00');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        roles: rolesRaw.split(',').map((s) => s.trim()).filter(Boolean),
        ecosystems: ecosystemsRaw.split(',').map((s) => s.trim()).filter(Boolean),
        failover_to: ['muse-2'],
        cron_interval_min: cronInterval,
        budget_points: budgetPoints,
        reset_rule: resetRule,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '注册失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">接入新 Agent（零代码注册）</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">提交后将设为试用期并自动触发 5 维摸底发卷</p>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">唯一 ID</label>
              <input
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="例如：kimi-1"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">显示名称</label>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="例如：Kimi 长文本助手"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">所属平台</label>
            <input
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              placeholder="例如：Moonshot Kimi"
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

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">定时间隔（分）</label>
              <input
                type="number"
                min={5}
                max={1440}
                value={cronInterval}
                onChange={(e) => setCronInterval(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs tabular-nums"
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
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">重置周期</label>
              <select
                value={resetRule}
                onChange={(e) => setResetRule(e.target.value as 'daily_00' | 'weekly_mon_00' | 'monthly_01')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
              >
                <option value="daily_00">每日 0 点</option>
                <option value="weekly_mon_00">每周一 0 点</option>
                <option value="monthly_01">每月 1 日</option>
              </select>
            </div>
          </div>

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
              {submitting ? '正在提交注册…' : '提交并触发摸底发卷'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
