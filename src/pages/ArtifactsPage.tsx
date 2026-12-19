import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, BookOpen, Check, ExternalLink, FileText, Globe, Save } from 'lucide-react';
import type { DashboardSnapshot } from '../types/hub';
import { RunStatusBadge } from '../components/StatusBadge';

interface ArtifactsPageProps {
  snapshot: DashboardSnapshot;
  onLoadMemory: (slug: string) => Promise<string>;
  onSaveMemory: (slug: string, content: string) => Promise<void>;
  onOpenRun: (runId: string) => void;
}

const MEMORY_SOFT_LIMIT = 1500;

export const ArtifactsPage: React.FC<ArtifactsPageProps> = ({
  snapshot,
  onLoadMemory,
  onSaveMemory,
  onOpenRun,
}) => {
  const [selectedSlug, setSelectedSlug] = useState(snapshot.projects[0]?.slug || 'general');
  const [memoryContent, setMemoryContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (
      snapshot.projects.length > 0 &&
      !snapshot.projects.some((p) => p.slug === selectedSlug)
    ) {
      setSelectedSlug(snapshot.projects[0].slug);
    }
  }, [snapshot.projects, selectedSlug]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotice(null);
    onLoadMemory(selectedSlug)
      .then((text) => {
        if (!cancelled) setMemoryContent(text);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSlug, onLoadMemory]);

  const charCount = useMemo(() => Array.from(memoryContent).length, [memoryContent]);
  const overLimit = charCount > MEMORY_SOFT_LIMIT;

  const projectRuns = useMemo(
    () => snapshot.runs.filter((r) => r.project === selectedSlug),
    [snapshot.runs, selectedSlug],
  );

  const handleSave = async () => {
    setSaving(true);
    setNotice(null);
    try {
      await onSaveMemory(selectedSlug, memoryContent);
      setNotice({ type: 'success', text: '已保存 PROJECT_MEMORY.md（携带 [pwa-action] 安全标记）。' });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : '保存失败，请重试。' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            产出物与项目记忆中心
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            按项目严格隔离长期规范，避免跨项目串味，并统一索引成品报告与已发布网站。
          </p>
        </div>

        <select
          value={selectedSlug}
          onChange={(e) => setSelectedSlug(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
        >
          {snapshot.projects.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}（{p.slug}）
            </option>
          ))}
        </select>
      </div>

      {/* PROJECT_MEMORY.md 在线编辑 */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              项目长期记忆（<code className="font-mono text-xs">projects/{selectedSlug}/PROJECT_MEMORY.md</code>）
            </h2>
          </div>
          <span
            className={`font-mono text-xs tabular-nums ${
              overLimit ? 'text-rose-600 font-semibold' : 'text-slate-500'
            }`}
          >
            {charCount} / {MEMORY_SOFT_LIMIT} 字
          </span>
        </div>

        {loading ? (
          <div className="h-40 flex items-center justify-center text-xs text-slate-400">正在读取记忆文档…</div>
        ) : (
          <textarea
            rows={8}
            value={memoryContent}
            onChange={(e) => setMemoryContent(e.target.value)}
            placeholder="在此编写仅适用于本项目的长期规范、品牌语气、排版偏好或避坑经验……"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 p-3 font-mono text-xs leading-relaxed focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />
        )}

        {overLimit && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            当前字数已超出建议上限 {MEMORY_SOFT_LIMIT} 字，建议精简以节省每个 Agent 的唤醒上下文额度（状态机硬截断为 1800 字）。
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className={`text-xs flex items-center gap-1 ${
              notice?.type === 'error'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {notice && (
              <>
                {notice.type === 'error' ? (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                )}
                {notice.text}
              </>
            )}
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? '正在提交…' : '保存项目记忆'}
          </button>
        </div>
      </section>

      {/* 该项目下的成品报告与网站 */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          该项目交付物与已发布站点（{projectRuns.length}）
        </h2>
        {projectRuns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-400">
            该项目尚无历史批次记录。
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {projectRuns.map((run) => (
              <div
                key={run.run_id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-card flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-400">{run.run_id}</span>
                    <RunStatusBadge status={run.status} />
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{run.title}</div>
                  <div className="font-mono text-[11px] text-slate-400 truncate">{run.final_delivery_path}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenRun(run.run_id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    查看详情与报告
                  </button>
                  {run.published_url && (
                    <a
                      href={run.published_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 px-3 py-1.5 text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      打开已发布网页
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
