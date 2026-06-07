import { describe, expect, it } from "vitest"
import { buildLabel } from "../tui"
import type { LastActivityOptions } from "../tui"

function settings(overrides: Partial<LastActivityOptions> = {}): LastActivityOptions {
  return {
    activeWindowMs: 5000,
    stalledWindowMs: 60000,
    showAgent: false,
    showTool: false,
    showDuration: false,
    showTokens: false,
    showCost: false,
    ...overrides,
  }
}

const now = 1700000000000

function activity(ageMs: number) {
  return { time: now - ageMs }
}

describe("buildLabel", () => {
  // ---- Highest priority: permission / question ----

  it("returns 'waiting on permission' regardless of other state", () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(1000),
      now,
      true, // waitingOnPermission
      false,
      false,
    )
    expect(result).toEqual({ text: "waiting on permission", tone: "warning" })
  })

  it("returns 'waiting on question' regardless of other state", () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(1000),
      now,
      false,
      true, // waitingOnQuestion
      false,
    )
    expect(result).toEqual({ text: "waiting on question", tone: "warning" })
  })

  it("prioritizes permission over question", () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(1000),
      now,
      true, // waitingOnPermission
      true, // waitingOnQuestion
      false,
    )
    expect(result).toEqual({ text: "waiting on permission", tone: "warning" })
  })

  // ---- Subagent pending ----

  it('returns "active now" when a subtask is pending', () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      undefined, // no activity
      now,
      false,
      false,
      true, // hasPendingSubtask
    )
    expect(result).toEqual({ text: "active now", tone: "success" })
  })

  it("shows activity for pending subtask even if stalled by age", () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(120000), // older than stalledWindowMs
      now,
      false,
      false,
      true,
    )
    expect(result).toEqual({ text: "active now", tone: "success" })
  })

  // ---- No activity data ----

  it('returns "active now" when no activity and status is busy', () => {
    const result = buildLabel(settings(), { type: "busy" }, undefined, now, false, false, false)
    expect(result).toEqual({ text: "active now", tone: "success" })
  })

  it('returns "idle" when no activity and status is idle', () => {
    const result = buildLabel(settings(), { type: "idle" }, undefined, now, false, false, false)
    expect(result).toEqual({ text: "idle", tone: "muted" })
  })

  it('returns "idle" when no activity and status is undefined', () => {
    const result = buildLabel(settings(), undefined, undefined, now, false, false, false)
    expect(result).toEqual({ text: "idle", tone: "muted" })
  })

  // ---- Retry state ----

  it("formats retry state with age", () => {
    const result = buildLabel(
      settings(),
      { type: "retry", attempt: 1, message: "oops", next: now + 5000 },
      activity(10000),
      now,
      false,
      false,
      false,
    )
    expect(result.tone).toBe("warning")
    expect(result.text).toBe("retrying 10s ago")
  })

  it("retry state overrides idle status", () => {
    const result = buildLabel(
      settings(),
      { type: "retry", attempt: 3, message: "fail", next: now + 15000 },
      activity(60000),
      now,
      false,
      false,
      false,
    )
    expect(result.tone).toBe("warning")
    expect(result.text).toBe("retrying 1m ago")
  })

  // ---- Idle status ----

  it('returns "last activity X ago" when status is idle', () => {
    const result = buildLabel(
      settings(),
      { type: "idle" },
      activity(30000),
      now,
      false,
      false,
      false,
    )
    expect(result).toEqual({ text: "last activity 30s ago", tone: "muted" })
  })

  // ---- Busy: within active window ----

  it('returns "active now" when age is within activeWindowMs', () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(2000), // 2s ago, within 5s window
      now,
      false,
      false,
      false,
    )
    expect(result).toEqual({ text: "active now", tone: "success" })
  })

  it('returns "active now" at exact boundary of activeWindowMs', () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(5000), // exactly at boundary
      now,
      false,
      false,
      false,
    )
    expect(result).toEqual({ text: "active now", tone: "success" })
  })

  // ---- Busy: stalled ----

  it('returns "possibly stalled" when age >= stalledWindowMs', () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(60000),
      now,
      false,
      false,
      false,
    )
    expect(result.tone).toBe("error")
    expect(result.text).toBe("possibly stalled 1m ago")
  })

  it('returns "possibly stalled" well beyond stalledWindowMs', () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(120000),
      now,
      false,
      false,
      false,
    )
    expect(result.tone).toBe("error")
    expect(result.text).toBe("possibly stalled 2m ago")
  })

  // ---- Busy: between active and stalled windows ----

  it('returns "last activity X ago" when age is between windows', () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(30000), // 30s > activeWindowMs(5s), < stalledWindowMs(60s)
      now,
      false,
      false,
      false,
    )
    expect(result).toEqual({ text: "last activity 30s ago", tone: "muted" })
  })

  // ---- Edge: just past active window ----

  it("falls through to 'last activity' just after active window", () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(5001), // 1ms past boundary
      now,
      false,
      false,
      false,
    )
    expect(result.tone).toBe("muted")
    expect(result.text).toBe("last activity 5s ago")
  })

  // ---- Just before stalled window ----

  it('returns "last activity" just before stalled window', () => {
    const result = buildLabel(
      settings(),
      { type: "busy" },
      activity(59999),
      now,
      false,
      false,
      false,
    )
    expect(result.tone).toBe("muted")
    expect(result.text).toBe("last activity 59s ago")
  })

  // ---- Custom window settings ----

  it("respects custom active and stalled windows", () => {
    const s = settings({ activeWindowMs: 10000, stalledWindowMs: 30000 })
    expect(
      buildLabel(s, { type: "busy" }, activity(5000), now, false, false, false),
    ).toEqual({ text: "active now", tone: "success" })

    expect(
      buildLabel(s, { type: "busy" }, activity(20000), now, false, false, false),
    ).toEqual({ text: "last activity 20s ago", tone: "muted" })

    expect(
      buildLabel(s, { type: "busy" }, activity(30000), now, false, false, false),
    ).toEqual({ text: "possibly stalled 30s ago", tone: "error" })
  })
})
