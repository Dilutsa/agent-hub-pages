import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  GitBranch,
  Globe,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Wand2,
  X,
} from 'lucide-react';
import type { AgentRecord, DagNode, ReleaseAssetItem, RunSnapshot } from '../types/hub';
import { DagGraph } from '../components/DagGraph';
import { MarkdownViewer } from '../components/MarkdownViewer';
import { NodeStatusBadge, PriorityBadge, RunStatusBadge } from '../components/StatusBadge';

interface RunDetailPageProps {
  run: RunSnapshot;
  agents: AgentRecord[];
  snapshotGeneratedAt: string;
  onBack: () => void;
  onSendCommand: (epicIssue: number, cmd: string) => Promise<void>;
  onRefreshSnapshot: () => Promise<string | null>;
  onLoadFinalDelivery: (run: RunSnapshot) => Promise<string>;
  onLoadReleases: (runId: string) => Promise<ReleaseAssetItem[]>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const RunDetailPage: React.FC<RunDetailPageProps> = ({
  run,
  agents,
  snapshotGeneratedAt,
  onBack,
  onSendCommand,
  onRefreshSnapshot,
  onLoadFinalDelivery,
  onLoadReleases,
}) => {
  const [activeTab, setActiveTab] = useState<'dag' | 'delivery'>('dag');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [reassignTarget, setReassignTarget] = useState<string>('');
  const [replanOpen, setReplanOpen] = useState(false);
  const [replanText, setReplanText] = useState('');

  const [toast, setToast] = useState<string | null>(null);
  const [cmdBusy, setCmdBusy] = useState(false);
  const [isPolling, setIsPolling] = useState(false);

  const [deliveryMd, setDeliveryMd] = useState<string>('');
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [releases, setReleases] = useState<ReleaseAssetItem[]>([]);

  const pollTimers = useRef<number[]>([]);
  const baseStampRef = useRef<string>(snapshotGeneratedAt);

  useEffect(() => {
    baseStampRef.current = snapshotGeneratedAt;
  }, [snapshotGeneratedAt]);

  useEffect(() => {
    return () => {
      pollTimers.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'delivery') return;
    let cancelled = false;
    setDeliveryLoading(true);
    Promise.all([onLoadFinalDelivery(run), onLoadReleases(run.run_id)])
      .then(([md, rel]) => {
        if (cancelled) return;
        setDeliveryMd(md);
        setReleases(rel);
      })
      .finally(() => {
        if (!cancelled) setDeliveryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, run, onLoadFinalDelivery, onLoadReleases]);

  const selectedNode: DagNode | null =
    run.nodes.find((n) => n.task_id === selectedNodeId) ?? null;

  useEffect(() => {
    if (selectedNode) setReassignTarget(selectedNode.assignee);
  }, [selectedNode]);

  const clearPolls = () => {
    pollTimers.current.forEach((id) => window.clearTimeout(id));
    pollTimers.current = [];
    setIsPolling(false);
  };

  /**
   * 乐观反馈 + 5s / 12s / 22s 三次递增自动轮询，直到 generated_at 更新即止
   */
  const dispatchCommandWithPolling = async (cmd: string, label: string) => {
    clearPolls();
    const initialStamp = baseStampRef.current;
    setCmdBusy(true);
    try {
      await onSendCommand(run.epic_issue, cmd);
      setToast(`「${label}」指令已送达，GitHub Actions 约 10~15 秒完成处理，正在自动刷新...`);
      setIsPolling(true);
      const delays = [5000, 12000, 22000];
      delays.forEach((ms, idx) => {
        const timerId = window.setTimeout(async () => {
          const nextStamp = await onRefreshSnapshot();
          if (nextStamp && nextStamp !== initialStamp) {
            clearPolls();
            setToast(`状态已同步更新（${new Date(nextStamp).toLocaleTimeString('zh-CN')}）。`);
          } else if (idx === delays.length - 1) {
            clearPolls();
            setToast('已完成 3 次自动刷新，若 Actions 仍在排队，可稍后手动点右上角刷新。');
          }
        }, ms);
        pollTimers.current.push(timerId);
      });
    } catch (err) {
      setIsPolling(false);
      setToast(err instanceof Error ? err.message : '指令发送失败，请重试。');
    } finally {
      setCmdBusy(false);
    }
  };

  const handleConfirmReplan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replanText.trim()) return;
    setReplanOpen(false);
    const desc = replanText.trim();
    setReplanText('');
    await dispatchCommandWithPolling(`/replan ${desc}`, '中途变更需求');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="mt-0.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
            aria-label="返回总览"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <PriorityBadge priority={run.priority} />
              <RunStatusBadge status={run.status} />
              <span className="font-mono text-xs text-slate-400">#{run.epic_issue} · {run.run_id}</span>
            </div>
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {run.title}
            </h1>
          </div>
        </div>

        {/* 条件操控栏 */}
        <div className="flex flex-wrap items-center gap-2">
          {run.status === 'awaiting_approval' && (
            <>
              <button
                type="button"
                disabled={cmdBusy}
                onClick={() => dispatchCommandWithPolling('/approve', '批准执行')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-60"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                批准执行
              </button>
              <button
                type="button"
                disabled={cmdBusy}
                onClick={() => dispatchCommandWithPolling('/cancel', '取消任务')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100"
              >
                <Ban className="w-3.5 h-3.5" />
                取消
              </button>
            </>
          )}

          {run.status === 'running' && (
            <>
              <button
                type="button"
                disabled={cmdBusy}
                onClick={() => dispatchCommandWithPolling('/pause', '一键急停暂停')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-400 disabled:opacity-60"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                一键急停暂停
              </button>
              <button
                type="button"
                disabled={cmdBusy}
                onClick={() => setReplanOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Wand2 className="w-3.5 h-3.5 text-sky-500" />
                中途变更需求
              </button>
              <button
                type="button"
                disabled={cmdBusy}
                onClick={() => dispatchCommandWithPolling('/cancel', '彻底取消')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100"
              >
                <Ban className="w-3.5 h-3.5" />
                彻底取消
              </button>
            </>
          )}

          {run.status === 'paused' && (
            <button
              type="button"
              disabled={cmdBusy}
              onClick={() => dispatchCommandWithPolling('/resume', '恢复执行')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-sky-500 disabled:opacity-60"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              恢复执行
            </button>
          )}
        </div>
      </div>

      {/* 乐观提示条 */}
      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/90 dark:bg-sky-950/60 px-3.5 py-2.5 text-xs text-sky-800 dark:text-sky-200">
          <span className="flex items-center gap-2">
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isPolling ? 'animate-spin' : ''}`} />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="text-sky-600 hover:text-sky-800">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 视图切换 Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('dag')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'dag'
              ? 'bg-slate-900 text-white dark:bg-sky-600'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <GitBranch className="w-3.5 h-3.5" />
          工作流路线图（{run.progress.done}/{run.progress.total}）
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('delivery')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'delivery'
              ? 'bg-slate-900 text-white dark:bg-sky-600'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          一页式成品总览
        </button>
      </div>

      {activeTab === 'dag' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className={selectedNode ? 'xl:col-span-2' : 'xl:col-span-3'}>
            <DagGraph
              nodes={run.nodes}
              selectedTaskId={selectedNodeId}
              onSelectNode={(n) => setSelectedNodeId(n.task_id)}
            />
          </div>

          {selectedNode && (
            <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-card space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-sm font-semibold">{selectedNode.task_id}</span>
                    <NodeStatusBadge status={selectedNode.status} />
                  </div>
                  <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">{selectedNode.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2">
                  <div className="text-slate-400 mb-0.5">当前负责</div>
                  <div className="font-mono font-medium">{selectedNode.assignee}</div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2">
                  <div className="text-slate-400 mb-0.5">质检官</div>
                  <div className="font-mono font-medium">{selectedNode.qa_agent}</div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">验收标准</h4>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  {selectedNode.acceptance_criteria.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>

              {selectedNode.outputs.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">产出物列表</h4>
                  <ul className="space-y-1.5">
                    {selectedNode.outputs.map((out, idx) => {
                      const p = typeof out === 'string' ? out : out.path;
                      const sum = typeof out === 'string' ? '' : out.summary;
                      return (
                        <li key={idx} className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2 text-xs">
                          <div className="font-mono text-[11px] text-sky-700 dark:text-sky-300 break-all">{p}</div>
                          {sum && <div className="text-slate-500 mt-0.5">{sum}</div>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {selectedNode.qa_notes.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">质检记录</h4>
                  <div className="space-y-1.5">
                    {selectedNode.qa_notes.map((note, idx) => (
                      <div key={idx} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300">
                        {note}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedNode.status !== 'done' && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    手动改派 Agent
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={reassignTarget}
                      onChange={(e) => setReassignTarget(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono text-xs"
                    >
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.id}（{a.display_name}）
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={cmdBusy || !reassignTarget || reassignTarget === selectedNode.assignee}
                      onClick={() =>
                        dispatchCommandWithPolling(
                          `/reassign ${selectedNode.task_id} ${reassignTarget}`,
                          `改派 ${selectedNode.task_id} → ${reassignTarget}`,
                        )
                      }
                      className="rounded-lg bg-slate-900 dark:bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      改派
                    </button>
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
      )}

      {activeTab === 'delivery' && (
        <div className="space-y-4">
          {run.published_url && (
            <div className="rounded-2xl border border-cyan-200 dark:border-cyan-800 bg-gradient-to-r from-cyan-50 to-sky-50 dark:from-cyan-950/50 dark:to-sky-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Globe className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-cyan-900 dark:text-cyan-200">
                    静态展示页已自动发布上线
                  </div>
                  <div className="font-mono text-xs text-cyan-700 dark:text-cyan-300 truncate mt-0.5">
                    {run.published_url}
                  </div>
                </div>
              </div>
              <a
                href={run.published_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-medium text-white hover:bg-cyan-500 shrink-0"
              >
                新标签打开
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-card">
            {deliveryLoading ? (
              <div className="py-10 text-center text-xs text-slate-400">正在加载成品报告…</div>
            ) : (
              <MarkdownViewer content={deliveryMd} />
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-card">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
              GitHub Releases 大文件产出物清单
            </h3>
            {releases.length === 0 ? (
              <p className="text-xs text-slate-400">本批次暂无挂载在 Releases 的大体积非代码文件。</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {releases.map((asset) => (
                  <li key={asset.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-mono text-slate-800 dark:text-slate-200 truncate">{asset.name}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">{formatBytes(asset.size)}</div>
                    </div>
                    <a
                      href={asset.download_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      下载
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Re-plan 弹窗 */}
      {replanOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleConfirmReplan}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">中途变更需求（增量 Re-plan）</h3>
              <button type="button" onClick={() => setReplanOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">已完成且可复用的节点将被自动保留，中枢仅重排新增或受影响部分。</p>
            <textarea
              rows={4}
              value={replanText}
              onChange={(e) => setReplanText(e.target.value)}
              placeholder="请描述你想追加或调整的需求内容……"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs leading-relaxed"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplanOpen(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-sky-500"
              >
                提交变更指令
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
