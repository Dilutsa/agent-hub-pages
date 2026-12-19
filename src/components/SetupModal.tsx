import React, { useState } from 'react';
import { KeyRound, ShieldCheck, Sparkles } from 'lucide-react';
import type { HubConfig } from '../types/hub';
import { HubGitHubClient } from '../lib/github-client';

interface SetupModalProps {
  initialConfig?: HubConfig | null;
  onSave: (config: HubConfig) => void;
  onEnterDemo: () => void;
}

export const SetupModal: React.FC<SetupModalProps> = ({ initialConfig, onSave, onEnterDemo }) => {
  const [owner, setOwner] = useState(initialConfig?.owner ?? '');
  const [coreRepo, setCoreRepo] = useState(initialConfig?.coreRepo ?? 'agent-hub-core');
  const [pagesRepo, setPagesRepo] = useState(initialConfig?.pagesRepo ?? 'agent-hub-pages');
  const [pat, setPat] = useState(initialConfig?.pat ?? '');
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedOwner = owner.trim();
    const trimmedCore = coreRepo.trim();
    const trimmedPages = pagesRepo.trim() || 'agent-hub-pages';
    const trimmedPat = pat.trim();
    if (!trimmedOwner || !trimmedCore || !trimmedPat) {
      setError('请完整填写 GitHub 用户名、核心仓名称与 Fine-grained PAT。');
      return;
    }

    setTesting(true);
    try {
      const client = new HubGitHubClient({
        owner: trimmedOwner,
        coreRepo: trimmedCore,
        pagesRepo: trimmedPages,
        pat: trimmedPat,
      });
      await client.verifyConnection();
      onSave({
        owner: trimmedOwner,
        coreRepo: trimmedCore,
        pagesRepo: trimmedPages,
        pat: trimmedPat,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '连接验证失败，请核对仓库信息与令牌权限。');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-card">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 dark:bg-sky-600 text-white">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              连接你的 Agent Hub 控制仓
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              零后端架构：凭据仅保存在当前设备浏览器本地（不上传任何第三方服务器）
            </p>
          </div>
        </div>

        <div className="mb-5 rounded-xl border border-sky-200/80 dark:border-sky-900 bg-sky-50/70 dark:bg-sky-950/40 p-3.5 text-xs text-sky-900 dark:text-sky-200 space-y-1.5">
          <div className="flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            Fine-grained PAT 最小权限清单
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-sky-800/90 dark:text-sky-200/90">
            <li>Repository access：仅勾选 <code className="font-mono">agent-hub-core</code></li>
            <li>Permissions → Contents：<strong>Read and write</strong></li>
            <li>Permissions → Issues：<strong>Read and write</strong></li>
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                GitHub 用户名 / Owner
              </label>
              <input
                type="text"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="例如：my-name"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                私有控制仓名
              </label>
              <input
                type="text"
                value={coreRepo}
                onChange={(e) => setCoreRepo(e.target.value)}
                placeholder="agent-hub-core"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              公开镜像仓名（可选）
            </label>
            <input
              type="text"
              value={pagesRepo}
              onChange={(e) => setPagesRepo(e.target.value)}
              placeholder="agent-hub-pages"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Fine-grained PAT 令牌
            </label>
            <input
              type="password"
              value={pat}
              onChange={(e) => setPat(e.target.value)}
              placeholder="github_pat_..."
              autoComplete="off"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="submit"
              disabled={testing}
              className="flex-1 rounded-xl bg-slate-900 dark:bg-sky-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 transition-colors"
            >
              {testing ? '正在校验仓库权限…' : '验证并进入控制台'}
            </button>
            <button
              type="button"
              onClick={onEnterDemo}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-sky-500" />
              预览演示模式
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
