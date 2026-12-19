export type RunStatus =
  | 'intake'
  | 'planning'
  | 'awaiting_approval'
  | 'running'
  | 'paused'
  | 'synthesizing'
  | 'publishing'
  | 'completed'
  | 'cancelled'
  | 'escalated';

export type NodeStatus =
  | 'pending'
  | 'ready'
  | 'executing'
  | 'ci_failed'
  | 'qa_pending'
  | 'rework'
  | 'done'
  | 'escalated'
  | 'cancelled';

export type QuotaHealth = 'green' | 'yellow' | 'red' | 'cooldown';
export type ManualQuotaOverride = 'green' | 'yellow' | 'red' | null;
export type AgentStatus = 'unverified' | 'probation' | 'active' | 'paused';
export type PresenceStatus = 'never_seen' | 'online' | 'suspected_offline' | 'offline';
export type PriorityLevel = 'P0' | 'P1' | 'P2';
export type SizeTier = 'S' | 'M' | 'L';

export interface HubConfig {
  owner: string;
  coreRepo: string;
  pagesRepo: string;
  pat: string;
}

export interface AgentRatings {
  schema_score: number;
  reasoning_score: number;
  coding_score: number;
  ecosystem_score: number;
  reliability_score: number;
}

export interface QuotaLedgerEntry {
  used_points: number;
  budget_points: number;
  health: QuotaHealth;
  effective_health?: QuotaHealth;
  manual_override: ManualQuotaOverride;
  cooldown_until: string | null;
  consecutive_timeouts: number;
  last_self_report: {
    health: string;
    note?: string;
    next_reset_hint?: string | null;
    reported_at?: string;
  } | null;
  last_reset_at: string;
  next_reset_at: string;
  presence?: PresenceStatus;
  activated_at?: string | null;
  last_seen_at?: string | null;
  last_ping_sent_at?: string | null;
  ping_deadline_at?: string | null;
  ping_requested_at?: string | null;
  heartbeat_issue?: number | null;
}

export interface AgentRecord {
  id: string;
  display_name: string;
  platform: string;
  connector_type: 'native_connector' | 'github_mcp';
  delivery_mode: 'comment_only' | 'pr_capable';
  status: AgentStatus;
  require_onboarding_benchmark?: boolean;
  idle_ping_hours?: number;
  roles: string[];
  failover_to: string[];
  cron_interval_min: number;
  cron_offset_min: number;
  quota_policy: {
    type: string;
    budget_points: number;
    reset_rule: 'daily_00' | 'weekly_mon_00' | 'monthly_01' | string;
  };
  ecosystems: string[];
  probation_stats: {
    completed: number;
    first_pass: number;
  };
  ratings: AgentRatings;
  presence?: PresenceStatus;
  activated_at?: string | null;
  last_seen_at?: string | null;
  ping_deadline_at?: string | null;
  heartbeat_issue?: number | null;
  quota?: QuotaLedgerEntry;
  pending_count?: number;
}

export interface AgentPreset {
  preset_id: string;
  label: string;
  description: string;
  suggested_id_prefix: string;
  default_display_name: string;
  platform: string;
  connector_type: 'native_connector' | 'github_mcp';
  delivery_mode: 'comment_only' | 'pr_capable';
  roles: string[];
  ecosystems: string[];
  cron_interval_min: number;
  quota_policy: {
    type: string;
    budget_points: number;
    reset_rule: 'daily_00' | 'weekly_mon_00' | 'monthly_01';
  };
  idle_ping_hours: number;
  ratings: AgentRatings;
}

export interface ProjectSummary {
  slug: string;
  name: string;
  description: string;
  default_size_tier: SizeTier;
  external_repo: string | null;
  created_at: string;
  run_count: number;
  has_memory: boolean;
}

export interface DagNodeOutput {
  path: string;
  type?: string;
  summary?: string;
}

export interface DagNode {
  task_id: string;
  title: string;
  issue_number: number | null;
  assignee: string;
  qa_agent: string;
  depends_on: string[];
  status: NodeStatus;
  weight_points: number;
  sla_minutes: number;
  rework_count: number;
  repair_count: number;
  reusable_on_replan: boolean;
  is_critical_path: boolean;
  publish_web_entry: string | null;
  required_capabilities: string[];
  acceptance_criteria: string[];
  outputs: Array<DagNodeOutput | string>;
  qa_notes: string[];
  sla_deadline_at?: string | null;
  claim_deadline_at?: string | null;
  next_wakeup?: string | null;
}

export interface RunSnapshot {
  run_id: string;
  project: string;
  title: string;
  epic_issue: number;
  status: RunStatus;
  priority: PriorityLevel;
  size_tier: SizeTier;
  publish_web: boolean;
  web_slug?: string | null;
  published_url: string | null;
  final_delivery_path: string;
  progress: { done: number; total: number };
  updated_at: string;
  nodes: DagNode[];
}

export interface RoutingConfig {
  primary_orchestrator: string | null;
  backup_orchestrators: string[];
  default_qa: string | null;
  default_synthesizer: string | null;
  default_memory_curator: string | null;
}

export interface DashboardSnapshot {
  schema_version: number;
  generated_at: string;
  routing?: RoutingConfig;
  presets?: AgentPreset[];
  summary: {
    total_runs: number;
    running: number;
    awaiting_approval: number;
    escalated: number;
    completed: number;
  };
  projects: ProjectSummary[];
  runs: RunSnapshot[];
  agents: AgentRecord[];
}

export interface CreateMissionPayload {
  projectSlug: string;
  newProjectName?: string;
  newProjectDescription?: string;
  title: string;
  description: string;
  priority: PriorityLevel;
  sizeTier: SizeTier;
  publishWeb: boolean;
  webSlug?: string;
  forceApproval: boolean;
}

export interface NewAgentPayload {
  id: string;
  display_name: string;
  platform: string;
  connector_type: 'native_connector' | 'github_mcp';
  delivery_mode: 'comment_only' | 'pr_capable';
  require_onboarding_benchmark: boolean;
  idle_ping_hours: number;
  roles: string[];
  ecosystems: string[];
  failover_to: string[];
  cron_interval_min: number;
  budget_points: number;
  quota_type?: string;
  reset_rule: 'daily_00' | 'weekly_mon_00' | 'monthly_01';
  ratings?: AgentRatings;
}

export interface ReleaseAssetItem {
  id: number;
  name: string;
  size: number;
  download_url: string;
  content_type: string;
}

export interface TextFileResult {
  path: string;
  content: string;
  sha: string;
}
