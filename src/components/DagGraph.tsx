import React, { useMemo } from 'react';
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import dagre from '@dagrejs/dagre';
import { Clock, Flame } from 'lucide-react';
import type { DagNode } from '../types/hub';
import { NodeStatusBadge } from './StatusBadge';

const NODE_WIDTH = 224;
const NODE_HEIGHT = 104;

interface CustomNodeData extends Record<string, unknown> {
  dagNode: DagNode;
  selected: boolean;
}

function formatDeadlineHint(node: DagNode): string | null {
  if (node.status === 'done' || node.status === 'cancelled') return null;
  const iso = node.sla_deadline_at || node.claim_deadline_at;
  if (!iso) return `SLA ${node.sla_minutes}m`;
  const diffMin = Math.round((Date.parse(iso) - Date.now()) / 60000);
  if (Number.isNaN(diffMin)) return `SLA ${node.sla_minutes}m`;
  if (diffMin <= 0) return '已超时待转派';
  return `剩余 ${diffMin}m`;
}

const TaskNodeCard: React.FC<NodeProps<Node<CustomNodeData>>> = ({ data }) => {
  const { dagNode, selected } = data;
  const deadline = formatDeadlineHint(dagNode);

  const borderClass = selected
    ? 'border-sky-500 ring-2 ring-sky-500/25'
    : dagNode.status === 'done'
      ? 'border-emerald-200 dark:border-emerald-800/80'
      : dagNode.status === 'escalated'
        ? 'border-rose-300 dark:border-rose-700'
        : dagNode.status === 'executing' || dagNode.status === 'qa_pending'
          ? 'border-sky-300 dark:border-sky-700'
          : 'border-slate-200 dark:border-slate-700';

  return (
    <div
      style={{ width: NODE_WIDTH, minHeight: NODE_HEIGHT }}
      className={`rounded-xl border bg-white dark:bg-slate-900 p-3 shadow-card transition-all cursor-pointer ${borderClass}`}
    >
      <Handle type="target" position={Position.Left} className="!w-2 !h-2 !bg-slate-400 !border-white dark:!border-slate-900" />
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
            {dagNode.task_id}
          </span>
          {dagNode.is_critical_path && (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400" title="关键路径">
              <Flame className="w-3 h-3" />
              关键
            </span>
          )}
        </div>
        <NodeStatusBadge status={dagNode.status} />
      </div>
      <div className="text-xs font-medium text-slate-800 dark:text-slate-200 line-clamp-2 leading-snug mb-2 min-h-[2rem]">
        {dagNode.title}
      </div>
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-100 dark:border-slate-800">
        <span className="font-mono truncate max-w-[116px]">{dagNode.assignee}</span>
        <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap">
          {deadline && (
            <>
              <Clock className="w-3 h-3" />
              {deadline}
            </>
          )}
          {!deadline && `${dagNode.weight_points}分`}
        </span>
      </div>
      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-sky-500 !border-white dark:!border-slate-900" />
    </div>
  );
};

const nodeTypes = {
  hubTask: TaskNodeCard,
};

interface DagGraphProps {
  nodes: DagNode[];
  selectedTaskId: string | null;
  onSelectNode: (node: DagNode) => void;
}

export const DagGraph: React.FC<DagGraphProps> = ({ nodes, selectedTaskId, onSelectNode }) => {
  const { flowNodes, flowEdges } = useMemo(() => {
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: 'LR', ranksep: 64, nodesep: 28, marginx: 24, marginy: 24 });

    for (const n of nodes) {
      g.setNode(n.task_id, { width: NODE_WIDTH, height: NODE_HEIGHT });
    }
    const edges: Edge[] = [];
    for (const n of nodes) {
      for (const dep of n.depends_on ?? []) {
        g.setEdge(dep, n.task_id);
        const isCritical = Boolean(n.is_critical_path && nodes.find((x) => x.task_id === dep)?.is_critical_path);
        edges.push({
          id: `${dep}->${n.task_id}`,
          source: dep,
          target: n.task_id,
          type: 'smoothstep',
          animated: n.status === 'executing' || n.status === 'ready',
          style: {
            stroke: isCritical ? '#0ea5e9' : '#94a3b8',
            strokeWidth: isCritical ? 2.2 : 1.5,
          },
        });
      }
    }

    dagre.layout(g);

    const rfNodes: Array<Node<CustomNodeData>> = nodes.map((n) => {
      const pos = g.node(n.task_id);
      return {
        id: n.task_id,
        type: 'hubTask',
        position: {
          x: (pos?.x ?? 0) - NODE_WIDTH / 2,
          y: (pos?.y ?? 0) - NODE_HEIGHT / 2,
        },
        data: {
          dagNode: n,
          selected: selectedTaskId === n.task_id,
        },
      };
    });

    return { flowNodes: rfNodes, flowEdges: edges };
  }, [nodes, selectedTaskId]);

  if (nodes.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 text-sm text-slate-500">
        当前批次尚处于中枢拆解阶段，暂无 DAG 子任务节点。
      </div>
    );
  }

  return (
    <div className="h-[400px] sm:h-[460px] w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/80">
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        nodesDraggable={false}
        nodesConnectable={false}
        onNodeClick={(_, node) => onSelectNode(node.data.dagNode)}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={18} size={1} color="rgba(148, 163, 184, 0.25)" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};
