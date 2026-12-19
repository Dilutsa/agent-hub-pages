import type { AgentPreset } from '../types/hub';

export const DEFAULT_AGENT_PRESETS: AgentPreset[] = [
  {
    preset_id: 'gemini_mcp',
    label: 'Gemini Agent（GitHub MCP）',
    description: '支持分支提 PR 与多文件研发，适合主中枢、代码评审与终审合卷',
    suggested_id_prefix: 'gemini',
    default_display_name: 'Gemini 全能单元',
    platform: 'Gemini Agent',
    connector_type: 'github_mcp',
    delivery_mode: 'pr_capable',
    roles: ['orchestrator', 'planner', 'qa', 'synthesizer', 'worker', 'code_reviewer'],
    ecosystems: ['coding', 'architecture', 'svg', 'long_context', 'github_pr', 'qa'],
    cron_interval_min: 15,
    quota_policy: { type: 'shared_compute', budget_points: 40, reset_rule: 'daily_00' },
    idle_ping_hours: 24,
    ratings: { schema_score: 90, reasoning_score: 95, coding_score: 95, ecosystem_score: 92, reliability_score: 82 },
  },
  {
    preset_id: 'meta_muse',
    label: 'Meta Muse（原生连接器）',
    description: '规划、质检与终审合卷稳健，适合做中枢或热备中枢',
    suggested_id_prefix: 'muse',
    default_display_name: 'Muse 全能单元',
    platform: 'Meta Muse',
    connector_type: 'native_connector',
    delivery_mode: 'comment_only',
    roles: ['orchestrator', 'planner', 'qa', 'synthesizer'],
    ecosystems: ['general', 'planning', 'qa', 'synthesis'],
    cron_interval_min: 15,
    quota_policy: { type: 'weekly_token', budget_points: 120, reset_rule: 'weekly_mon_00' },
    idle_ping_hours: 24,
    ratings: { schema_score: 92, reasoning_score: 93, coding_score: 78, ecosystem_score: 80, reliability_score: 90 },
  },
  {
    preset_id: 'lingguang',
    label: '蚂蚁灵光（原生连接器）',
    description: '前端页面、中文工具与文案执行主力，日额度充裕',
    suggested_id_prefix: 'lingguang',
    default_display_name: '灵光执行单元',
    platform: '蚂蚁灵光',
    connector_type: 'native_connector',
    delivery_mode: 'comment_only',
    roles: ['worker'],
    ecosystems: ['web_frontend', 'flash_app', 'copywriting', 'general', 'chinese_tools'],
    cron_interval_min: 15,
    quota_policy: { type: 'unlimited_throttled', budget_points: 150, reset_rule: 'daily_00' },
    idle_ping_hours: 24,
    ratings: { schema_score: 86, reasoning_score: 85, coding_score: 86, ecosystem_score: 90, reliability_score: 88 },
  },
  {
    preset_id: 'xiaodou',
    label: '字节小豆/豆包（原生连接器）',
    description: '抖音生态、短视频热点与中文社媒文案专长',
    suggested_id_prefix: 'xiaodou',
    default_display_name: '小豆生态单元',
    platform: '字节小豆/豆包',
    connector_type: 'native_connector',
    delivery_mode: 'comment_only',
    roles: ['worker'],
    ecosystems: ['douyin', 'short_video', 'chinese_trends', 'copywriting'],
    cron_interval_min: 30,
    quota_policy: { type: 'daily_credit', budget_points: 60, reset_rule: 'daily_00' },
    idle_ping_hours: 24,
    ratings: { schema_score: 85, reasoning_score: 82, coding_score: 70, ecosystem_score: 98, reliability_score: 86 },
  },
  {
    preset_id: 'today',
    label: 'Today AI（记忆与简报）',
    description: '低频长周期记忆沉淀与简报总管，默认 48 小时空闲探针',
    suggested_id_prefix: 'today',
    default_display_name: 'Today 记忆单元',
    platform: 'Today AI',
    connector_type: 'native_connector',
    delivery_mode: 'comment_only',
    roles: ['memory_curator', 'digest'],
    ecosystems: ['memory', 'digest', 'knowledge', 'planning'],
    cron_interval_min: 180,
    quota_policy: { type: 'total_pool', budget_points: 30, reset_rule: 'weekly_mon_00' },
    idle_ping_hours: 48,
    ratings: { schema_score: 88, reasoning_score: 86, coding_score: 68, ecosystem_score: 92, reliability_score: 90 },
  },
  {
    preset_id: 'hark',
    label: 'Hark Pro Free（网页外勤）',
    description: '浏览器外勤、网页抓取与视觉走查，注意隐藏限流阈值',
    suggested_id_prefix: 'hark',
    default_display_name: 'Hark 外勤单元',
    platform: 'Hark Pro Free',
    connector_type: 'native_connector',
    delivery_mode: 'comment_only',
    roles: ['worker'],
    ecosystems: ['browser_handoff', 'web_scraping', 'visual_qa'],
    cron_interval_min: 60,
    quota_policy: { type: 'hidden_cap', budget_points: 16, reset_rule: 'daily_00' },
    idle_ping_hours: 24,
    ratings: { schema_score: 82, reasoning_score: 84, coding_score: 72, ecosystem_score: 95, reliability_score: 76 },
  },
  {
    preset_id: 'custom',
    label: '自定义通用 Agent',
    description: '任意兼容 GitHub MCP 或原生连接器的自定义智能体',
    suggested_id_prefix: 'agent',
    default_display_name: '自定义协作单元',
    platform: '自定义平台',
    connector_type: 'native_connector',
    delivery_mode: 'comment_only',
    roles: ['worker'],
    ecosystems: ['general'],
    cron_interval_min: 30,
    quota_policy: { type: 'daily_credit', budget_points: 40, reset_rule: 'daily_00' },
    idle_ping_hours: 24,
    ratings: { schema_score: 75, reasoning_score: 75, coding_score: 75, ecosystem_score: 75, reliability_score: 75 },
  },
];

export function suggestAgentId(prefix: string, existingIds: string[]): string {
  const cleanPrefix = prefix.trim().toLowerCase().replace(/[^a-z0-9-]/g, '') || 'agent';
  for (let i = 1; i <= 99; i += 1) {
    const candidate = `${cleanPrefix}-${i}`;
    if (!existingIds.includes(candidate)) return candidate;
  }
  return `${cleanPrefix}-${Date.now().toString().slice(-3)}`;
}

/**
 * 动态生成角色解耦版 Agent 定时唤醒 Prompt（自动区分 GitHub MCP 与原生连接器）
 */
export function buildAgentSetupPrompt({
  agentId,
  connectorType,
  repoFullName,
}: {
  agentId: string;
  connectorType: 'native_connector' | 'github_mcp';
  repoFullName: string;
}): string {
  const id = agentId.trim() || '<agent_id>';
  const repo = repoFullName.trim() || '<owner>/agent-hub-core';
  if (connectorType === 'github_mcp') {
    return `你是 Agent Hub 的全能协作单元 \`${id}\`（角色解耦模式 · Issues 纯文本直读版）。每次定时唤醒请严格执行以下 4 步：
1. 【优先走 Issues 直读，免调用 get_file_contents】通过 GitHub MCP 的 Issues 查询工具（\`list_issues\`，条件：\`owner/repo = ${repo}\`、\`state = open\`、\`labels = type:agent-ops,agent:${id}\`）找到你的专属 \`[Agent 握手与心跳]\` Issue，直接读取正文里的 \`<!-- INBOX_MIRROR_START --> ... <!-- INBOX_MIRROR_END -->\` JSON 区块（只有查不到该 Issue 时才回退读取 \`.orchestrator/inbox/${id}.json\`）。
2. 若 JSON 中 \`pending\` 数组为空 \`[]\`，立即结束本次运行；禁止读其他文件、禁止建分支、禁止发评论。
3. 若 \`pending\` 非空，仅处理队头 \`pending[0]\`：直接阅读同一个 Issue 正文内嵌的「队头任务上下文包」（若未内嵌再按 \`pending[0].context_pack_path\` 读取），完全以其中写明的 \`action\`、目标要求与强制回复模板为准（支持全部动作：\`activate\` / \`ping\` / \`plan\` / \`replan\` / \`execute\` / \`qa\` / \`synthesize\` / \`curate_memory\` / \`onboarding_test\`）。
4. 交付规则：
   - 握手激活（\`activate\`）与测活心跳（\`ping\`）直接按模板回复极简回执至 \`pending[0].issue_number\`（无需读取其他文件）；
   - 单文件交付、规划（交 \`dag.json\`）、质检（仅给结论与 \`decision\` 不写业务代码）、终审合卷（交 \`FINAL_DELIVERY.md\`）、记忆沉淀（交 <=1500 字 \`PROJECT_MEMORY.md\`）均直接评论交付至 \`pending[0].issue_number\`；
   - 多文件代码任务（\`execute\`）可从 \`main\` 切出分支 \`task/<run_id>/<task_id>\`，仅修改 \`pending[0].output_dir\` 内文件后提 PR，并在 \`pending[0].issue_number\` 评论附上 \`# AGENT_RECEIPT_V1\` 回执（填 \`delivery_channel: "pr"\` 与 \`pr_number\`）。
如遇 429 或额度不足，请在 \`quota_report.health\` 如实填 \`"red"\`。严禁授予或使用 \`Workflows\` 写权限，严禁直推 \`main\`，严禁泄露密钥或引用其他项目记忆。`;
  }

  return `你是 Agent Hub 的全能协作单元 \`${id}\`（角色解耦模式）。每次定时唤醒请严格执行以下 4 步：
1. 优先读取私有仓 \`${repo}\` 的 \`.orchestrator/inbox/${id}.json\`；若连接器无法返回文件正文（例如只返回 SHA 或下载提示），改为查询标签 \`type:agent-ops,agent:${id}\` 的 open Issue，直接读取正文里的 \`INBOX_MIRROR\` 纯文本区块。
2. 若 \`pending\` 数组为空 \`[]\`，立即结束本次运行；禁止读取其他文件，禁止发表任何评论。
3. 若 \`pending\` 非空，仅处理队头 \`pending[0]\`：读取 \`pending[0].context_pack_path\`（或 Issue 内嵌的「队头任务上下文包」），完全以其中写明的 \`action\` 与强制回复模板为准（支持 \`activate\` / \`ping\` / \`plan\` / \`replan\` / \`execute\` / \`qa\` / \`synthesize\` / \`curate_memory\` / \`onboarding_test\` 任意动作；若被 PWA 切为主中枢或质检官可直接接管）。
4. 严格按模板回复至 \`pending[0].issue_number\`（总长控制在 45,000 字以内；\`activate\`/\`ping\` 仅回复极简回执；\`qa\` 仅审阅打分不写业务代码）。
如遇 429 或额度不足，请在 \`quota_report.health\` 如实填 \`"red"\`。严禁直推 \`main\`，严禁包含密钥或引用其他项目记忆。`;
}
