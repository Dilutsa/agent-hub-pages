import React, { useState } from 'react';
import { Globe, Send, ShieldAlert } from 'lucide-react';
import type { CreateMissionPayload, PriorityLevel, ProjectSummary, SizeTier } from '../types/hub';

interface NewMissionPageProps {
  projects: ProjectSummary[];
  primaryOrchestrator?: string | null;
  onSubmit: (payload: CreateMissionPayload) => Promise<{ issueNumber: number; runId: string }>;
  onCreated: (runId: string) => void;
}

const TIER_INFO: Record<SizeTier, { label: string; desc: string }> = {
  S: { label: 'S 档（轻量）', desc: '最多 3 单 / 12 分' },
  M: { label: 'M 档（标准）', desc: '最多 6 单 / 28 分' },
  L: { label: 'L 档（大型）', desc: '最多 10 单 / 50 分' },
};

export const NewMissionPage: React.FC<NewMissionPageProps> = ({
  projects,
  primaryOrchestrator = null,
  onSubmit,
  onCreated,
}) => {
  const [creatingNewProject, setCreatingNewProject] = useState(false);
  const [projectSlug, setProjectSlug] = useState(projects[0]?.slug || 'general');
  const [newSlug, setNewSlug] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('P1');
  const [sizeTier, setSizeTier] = useState<SizeTier>('M');
  const [publishWeb, setPublishWeb] = useState(false);
  const [webSlug, setWebSlug] = useState('');
  const [forceApproval, setForceApproval] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const effectiveSlug = (creatingNewProject ? newSlug : projectSlug).trim().toLowerCase();
    if (!effectiveSlug || !/^[a-z0-9][a-z0-9-]{0,47}$/.test(effectiveSlug)) {
      setError('项目标识（slug）仅支持小写字母、数字和连字符。');
      return;
    }
    if (creatingNewProject && !newName.trim()) {
      setError('新建项目时请填写项目中文名称。');
      return;
    }
    if (!title.trim()) {
      setError('请填写任务标题。');
      return;
    }
    if (!description.trim()) {
      setError('请填写自然语言需求说明。');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSubmit({
        projectSlug: effectiveSlug,
        ...(creatingNewProject
          ? { newProjectName: newName.trim(), newProjectDescription: newDesc.trim() }
          : {}),
        title: title.trim(),
        description: description.trim(),
        priority,
        sizeTier,
        publishWeb,
        webSlug: publishWeb ? webSlug.trim().toLowerCase() || undefined : undefined,
        forceApproval,
      });
      setSuccessMsg(
        primaryOrchestrator
          ? `任务 #${res.issueNumber}（批次 ${res.runId}）已投递给当前主中枢 ${primaryOrchestrator}，预计 15 分钟内完成拆解。`
          : `任务 #${res.issueNumber}（批次 ${res.runId}）已暂存为「待我确认」，请先前往「舰队与额度」接入并激活中枢 Agent。`,
      );
      setTimeout(() => onCreated(res.runId), 600);
    } catch (err) {
      setError(err instanceof Error ? err.message : '任务投递失败，请重试。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          发起新任务
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {primaryOrchestrator ? (
            <>
              只需用自然语言描述目标，当前主中枢{' '}
              <code className="font-mono text-sky-600 dark:text-sky-400">{primaryOrchestrator}</code>{' '}
              将依据实时可用 Agent 名录自动拆解 DAG 并派单。
            </>
          ) : (
            '当前尚未指定已激活的主中枢，新任务将暂存为「待我确认」，请先前往「舰队与额度」接入并激活 Agent。'
          )}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-card space-y-4"
      >
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              归属大项目
            </label>
            <button
              type="button"
              onClick={() => setCreatingNewProject((v) => !v)}
              className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
            >
              {creatingNewProject ? '切换选择已有项目' : '+ 新建项目'}
            </button>
          </div>
          {!creatingNewProject ? (
            <select
              value={projectSlug}
              onChange={(e) => setProjectSlug(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm"
            >
              {projects.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}（{p.slug}）
                </option>
              ))}
            </select>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  placeholder="项目 slug（如 personal-tools）"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs"
                />
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="项目中文名（如 个人效率工具）"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="项目简介（可选）"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            任务标题 <span className="text-rose-500">*</span>
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：端午龙舟折纸爆款策划与移动端展示页"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            自然语言需求说明 <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="描述期望产出、目标受众、风格偏好与关键约束……"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm leading-relaxed focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              优先级
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['P0', 'P1', 'P2'] as PriorityLevel[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition-colors ${
                    priority === p
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-500 dark:bg-sky-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              规模预算档
            </label>
            <select
              value={sizeTier}
              onChange={(e) => setSizeTier(e.target.value as SizeTier)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {(['S', 'M', 'L'] as SizeTier[]).map((t) => (
                <option key={t} value={t}>
                  {TIER_INFO[t].label} · {TIER_INFO[t].desc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
            <input
              type="checkbox"
              checked={publishWeb}
              onChange={(e) => setPublishWeb(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <div className="flex-1 text-xs">
              <div className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-cyan-600" />
                需要自动发布为公网静态网站
              </div>
              <p className="text-slate-500 mt-0.5">合卷完成后自动触发 03-publish-pages.yml 同步至公开仓 /sites/ 子路径。</p>
            </div>
          </label>

          {publishWeb && (
            <div className="pl-7">
              <input
                value={webSlug}
                onChange={(e) => setWebSlug(e.target.value)}
                placeholder="自定义网址 slug（选填，例如 dragon-boat-guide）"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs"
              />
            </div>
          )}

          <label className="flex items-start gap-2.5 cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
            <input
              type="checkbox"
              checked={forceApproval}
              onChange={(e) => setForceApproval(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            <div className="flex-1 text-xs">
              <div className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                中枢拆完后先等我批准再开跑
              </div>
              <p className="text-slate-500 mt-0.5">拆解完成后先停留在「待我确认」，你在控制台点批准后才正式派发执行。</p>
            </div>
          </label>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            {successMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-sky-600 px-4 py-3 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 transition-colors"
        >
          <Send className="w-4 h-4" />
          {submitting ? '正在投递至 GitHub 中枢…' : '立即投递任务'}
        </button>
      </form>
    </div>
  );
};
