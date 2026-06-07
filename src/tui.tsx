/** @jsxImportSource @opentui/solid */

import type { TuiPlugin, TuiPluginApi } from "@opencode-ai/plugin/tui"
import { createMemo, createSignal, onCleanup, onMount } from "solid-js"

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PLUGIN_ID = "opencode-activity"
const DEFAULT_ACTIVE_WINDOW_MS = 5_000
const DEFAULT_STALLED_WINDOW_MS = 60_000
const MIN_STALLED_GAP_MS = 1_000
const EMPTY_LIST: readonly never[] = []

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Activity = { time: number }
type Part = ReturnType<TuiPluginApi["state"]["part"]>[number]
type SessionStatus = ReturnType<TuiPluginApi["state"]["session"]["status"]>
type Tone = "muted" | "success" | "warning" | "error"

export type LastActivityOptions = {
  activeWindowMs: number
  stalledWindowMs: number
  showAgent: boolean
  showTool: boolean
  showDuration: boolean
  showTokens: boolean
  showCost: boolean
  agentColors?: Record<string, string>
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Return the highest finite, positive number from the given values. */
export function latestTime(...values: Array<number | undefined>): number | undefined {
  let latest: number | undefined
  for (const value of values) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) continue
    if (latest === undefined || value > latest) latest = value
  }
  return latest
}

export function readPositiveInt(value: unknown, fallback: number): number {
  const candidate = typeof value === "string" && value.trim() ? Number(value) : value
  if (typeof candidate !== "number" || !Number.isFinite(candidate)) return fallback
  const normalized = Math.floor(candidate)
  return normalized > 0 ? normalized : fallback
}

export function readBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value
  if (value === "true" || value === "1") return true
  if (value === "false" || value === "0") return false
  return fallback
}

export function normalizeOptions(raw: Record<string, unknown> | undefined): LastActivityOptions {
  const activeWindowMs = readPositiveInt(raw?.activeWindowMs, DEFAULT_ACTIVE_WINDOW_MS)
  const stalledWindowMs = Math.max(
    readPositiveInt(raw?.stalledWindowMs, DEFAULT_STALLED_WINDOW_MS),
    activeWindowMs + MIN_STALLED_GAP_MS,
  )
  const showAgent = readBoolean(raw?.showAgent, false)
  const showTool = readBoolean(raw?.showTool, false)
  const showDuration = readBoolean(raw?.showDuration, false)
  const showTokens = readBoolean(raw?.showTokens, false)
  const showCost = readBoolean(raw?.showCost, false)
  const agentColors = (raw?.agentColors && typeof raw.agentColors === "object")
    ? raw.agentColors as Record<string, string>
    : undefined
  return {
    activeWindowMs,
    stalledWindowMs,
    showAgent,
    showTool,
    showDuration,
    showTokens,
    showCost,
    agentColors,
  }
}

// ---------------------------------------------------------------------------
// Activity extraction
// ---------------------------------------------------------------------------

export function readPartTimestamp(part: Part): number | undefined {
  switch (part.type) {
    case "reasoning":
      return latestTime(part.time.end, part.time.start)
    case "text":
      return latestTime(part.time?.end, part.time?.start)
    case "tool": {
      if (part.state.status === "running") return latestTime(part.state.time.start)
      if (part.state.status === "completed" || part.state.status === "error")
        return latestTime(part.state.time.end, part.state.time.start)
      return undefined
    }
    case "retry":
      return latestTime(part.time.created)
    default:
      return undefined
  }
}

function latestActivity(api: TuiPluginApi, sessionID: string): Activity | undefined {
  const session = api.state.session.get(sessionID)
  const messages = api.state.session.messages(sessionID)

  let activity: Activity | undefined = latestTime(session?.time.updated)
    ? { time: latestTime(session?.time.updated)! }
    : undefined

  for (const message of messages) {
    const messageTime =
      message.role === "assistant"
        ? latestTime(message.time.completed, message.time.created)
        : latestTime(message.time.created)
    if (messageTime !== undefined && (!activity || messageTime > activity.time)) {
      activity = { time: messageTime }
    }

    for (const part of api.state.part(message.id)) {
      const partTime = readPartTimestamp(part)
      if (partTime !== undefined && (!activity || partTime > activity.time)) {
        activity = { time: partTime }
      }
    }
  }

  return activity
}

// ---------------------------------------------------------------------------
// Agent & tool helpers
// ---------------------------------------------------------------------------

function getAgentName(api: TuiPluginApi, sessionID: string): string | undefined {
  const session = api.state.session.get(sessionID)
  if (session?.agent) return session.agent
  // Fallback to last assistant message's agent
  const messages = api.state.session.messages(sessionID)
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]
    if (m.role === "assistant" && "agent" in m) {
      const agent = (m as Record<string, unknown>).agent
      if (typeof agent === "string") return agent
    }
  }
  return undefined
}

function getRunningTool(api: TuiPluginApi, sessionID: string): string | undefined {
  const messages = api.state.session.messages(sessionID)
  for (let i = messages.length - 1; i >= 0; i--) {
    for (const part of api.state.part(messages[i].id)) {
      if (part.type === "tool" && part.state.status === "running") {
        return part.tool
      }
    }
  }
  return undefined
}

function getPendingSubtask(
  api: TuiPluginApi,
  sessionID: string,
): { agent: string; description: string } | undefined {
  const messages = api.state.session.messages(sessionID)
  if (messages.length === 0) return undefined
  const parts = api.state.part(messages[messages.length - 1].id)
  for (const part of parts) {
    // Direct SubtaskPart (if created by the platform)
    if (part.type === "subtask") {
      return { agent: part.agent, description: part.description }
    }
    // Delegation via ToolPart (e.g. the `task` tool spawns subagents)
    if (
      part.type === "tool" &&
      (part.state.status === "running" || part.state.status === "pending")
    ) {
      const input = part.state.input as Record<string, unknown> | undefined
      const agent = typeof input?.subagent_type === "string"
        ? input.subagent_type
        : undefined
      if (agent) {
        const description =
          typeof input?.description === "string"
            ? input.description
            : part.tool
        return { agent, description }
      }
    }
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

export function formatDuration(ms: number): string {
  if (ms < 0) return "0s"
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${minutes % 60}m`
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

export function formatCost(c: number): string {
  if (c >= 1) return `$${c.toFixed(2)}`
  return `¢${Math.round(c * 100)}`
}

export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str
  return str.slice(0, maxLen - 1) + "…"
}

// ---------------------------------------------------------------------------
// Agent color mapping
// ---------------------------------------------------------------------------

const DEFAULT_AGENT_COLORS: Record<string, keyof TuiPluginApi["theme"]["current"]> = {
  orchestrator: "primary",
  fixer: "success",
  explorer: "info",
  oracle: "secondary",
  designer: "accent",
  librarian: "textMuted",
  general: "success",
}

function resolveAgentColor(
  agent: string | undefined,
  settings: LastActivityOptions,
  theme: TuiPluginApi["theme"]["current"],
): typeof theme.text {
  if (!agent) return theme.text
  const overrides = settings.agentColors
  if (overrides) {
    const override = overrides[agent]
    if (override) return override as unknown as typeof theme.text
  }
  const mapped = DEFAULT_AGENT_COLORS[agent]
  if (mapped) return theme[mapped] as typeof theme.text
  return theme.text
}

// ---------------------------------------------------------------------------
// Label formatting
// ---------------------------------------------------------------------------

export function formatAgo(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  if (seconds < 5) return "just now"
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function buildLabel(
  settings: LastActivityOptions,
  status: SessionStatus | undefined,
  activity: Activity | undefined,
  now: number,
  waitingOnPermission: boolean,
  waitingOnQuestion: boolean,
  hasPendingSubtask: boolean,
): { text: string; tone: Tone } {
  // Permission / question pending — always highest priority
  if (waitingOnPermission) {
    return {
      text: "waiting on permission",
      tone: "warning",
    }
  }
  if (waitingOnQuestion) {
    return {
      text: "waiting on question",
      tone: "warning",
    }
  }

  // Subagent delegated and running — subagent is actively working
  if (hasPendingSubtask) {
    return { text: "active now", tone: "success" }
  }

  // No activity data at all
  if (!activity) {
    return status?.type === "busy"
      ? { text: "active now", tone: "success" }
      : { text: "idle", tone: "muted" }
  }

  const age = Math.max(0, now - activity.time)

  // Retry state
  if (status?.type === "retry") {
    return {
      text: `retrying ${formatAgo(age)}`,
      tone: "warning",
    }
  }

  // Idle session
  if (status?.type === "idle") {
    return {
      text: `last activity ${formatAgo(age)}`,
      tone: "muted",
    }
  }

  // Busy session — check age thresholds
  if (age <= settings.activeWindowMs) {
    return { text: "active now", tone: "success" }
  }

  if (age >= settings.stalledWindowMs) {
    return {
      text: `possibly stalled ${formatAgo(age)}`,
      tone: "error",
    }
  }

  return {
    text: `last activity ${formatAgo(age)}`,
    tone: "muted",
  }
}

// ---------------------------------------------------------------------------
// UI Component
// ---------------------------------------------------------------------------

function ActivityIndicator(props: {
  api: TuiPluginApi
  sessionID: string
  settings: LastActivityOptions
}) {
  // Tick every second so "Xs ago" labels stay fresh
  const [tick, setTick] = createSignal(Date.now())
  onMount(() => {
    const timer = setInterval(() => setTick(Date.now()), 1_000)
    onCleanup(() => clearInterval(timer))
  })

  const status = createMemo<SessionStatus | undefined>(() =>
    props.api.state.session.status(props.sessionID),
  )
  const permissions = createMemo(
    () => props.api.state.session.permission(props.sessionID) ?? EMPTY_LIST,
  )
  const questions = createMemo(
    () => props.api.state.session.question(props.sessionID) ?? EMPTY_LIST,
  )
  const last = createMemo(() => latestActivity(props.api, props.sessionID))

  const session = createMemo(() => props.api.state.session.get(props.sessionID))
  const theme = createMemo(() => props.api.theme.current)

  const pendingSubtask = createMemo(() =>
    getPendingSubtask(props.api, props.sessionID),
  )
  const agent = createMemo(() => {
    const parentAgent = getAgentName(props.api, props.sessionID)
    const subtask = pendingSubtask()
    if (subtask) return `${parentAgent || "agent"} → ${subtask.agent}`
    return parentAgent
  })
  const tool = createMemo(() => {
    const subtask = pendingSubtask()
    if (subtask?.description) return truncate(subtask.description, 60)
    const running = getRunningTool(props.api, props.sessionID)
    if (running) return running
    return undefined
  })
  const colorAgent = createMemo(() => {
    const subtask = pendingSubtask()
    if (subtask) return subtask.agent
    return getAgentName(props.api, props.sessionID)
  })
  const agentColor = createMemo(() => resolveAgentColor(colorAgent(), props.settings, theme()))

  const duration = createMemo(() =>
    formatDuration(Math.max(0, tick() - (session()?.time.created ?? tick()))),
  )
  const tokenInfo = createMemo(() => session()?.tokens)
  const costInfo = createMemo(() => session()?.cost)

  const view = createMemo(() =>
    buildLabel(
      props.settings,
      status(),
      last(),
      tick(),
      permissions().length > 0,
      questions().length > 0,
      pendingSubtask() != null,
    ),
  )

  const label = createMemo(() => {
    const parts: string[] = []
    const s = props.settings

    if (s.showAgent && agent()) parts.push(agent()!)
    if (s.showTool && tool()) parts.push(tool()!)
    if (s.showDuration) parts.push(duration())
    if (s.showTokens && tokenInfo()) {
      const t = tokenInfo()!
      const in_ = formatTokens(t.input)
      const out = formatTokens(t.output)
      parts.push(`↑${in_} ↓${out}`)
    }
    if (s.showCost && costInfo() != null) parts.push(formatCost(costInfo()!))
    parts.push(view().text)
    return parts.join(" • ")
  })

  const color = createMemo(() => {
    if (view().tone === "warning") return theme().warning
    if (view().tone === "error") return theme().error
    return agentColor()
  })

  return <text fg={color()}>{label()}</text>
}

// ---------------------------------------------------------------------------
// Plugin entry point
// ---------------------------------------------------------------------------

const tui: TuiPlugin = async (api, options) => {
  const settings = normalizeOptions(options)

  api.slots.register({
    order: 100,
    slots: {
      session_prompt_right(_ctx, props) {
        return (
          <ActivityIndicator api={api} sessionID={props.session_id} settings={settings} />
        )
      },
    },
  })
}

export default {
  id: PLUGIN_ID,
  tui,
}
