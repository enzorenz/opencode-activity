import { describe, expect, it } from "vitest"
import { normalizeOptions } from "../tui"

describe("normalizeOptions", () => {
  it("returns defaults when passed undefined", () => {
    const result = normalizeOptions(undefined)
    expect(result.activeWindowMs).toBe(5000)
    expect(result.stalledWindowMs).toBe(60000)
    expect(result.showAgent).toBe(false)
    expect(result.showTool).toBe(false)
    expect(result.showDuration).toBe(false)
    expect(result.showTokens).toBe(false)
    expect(result.showCost).toBe(false)
    expect(result.agentColors).toBeUndefined()
  })

  it("returns defaults when passed an empty object", () => {
    const result = normalizeOptions({})
    expect(result.activeWindowMs).toBe(5000)
    expect(result.stalledWindowMs).toBe(60000)
  })

  it("parses activeWindowMs as a number", () => {
    const result = normalizeOptions({ activeWindowMs: 10000 })
    expect(result.activeWindowMs).toBe(10000)
  })

  it("parses activeWindowMs from a string", () => {
    const result = normalizeOptions({ activeWindowMs: "10000" })
    expect(result.activeWindowMs).toBe(10000)
  })

  it("falls back to default for invalid activeWindowMs", () => {
    expect(normalizeOptions({ activeWindowMs: 0 }).activeWindowMs).toBe(5000)
    expect(normalizeOptions({ activeWindowMs: -1 }).activeWindowMs).toBe(5000)
    expect(normalizeOptions({ activeWindowMs: "abc" }).activeWindowMs).toBe(5000)
  })

  it("parses stalledWindowMs as a number", () => {
    const result = normalizeOptions({ stalledWindowMs: 120000 })
    expect(result.stalledWindowMs).toBe(120000)
  })

  it("parses stalledWindowMs from a string", () => {
    const result = normalizeOptions({ stalledWindowMs: "120000" })
    expect(result.stalledWindowMs).toBe(120000)
  })

  it("enforces stalledWindowMs >= activeWindowMs + 1000", () => {
    // stalled=60000, active=100000 → stalled should become 101000
    const result = normalizeOptions({ activeWindowMs: 100000, stalledWindowMs: 60000 })
    expect(result.activeWindowMs).toBe(100000)
    expect(result.stalledWindowMs).toBe(101000)
  })

  it("allows stalledWindowMs equal to activeWindowMs + 1000", () => {
    const result = normalizeOptions({ activeWindowMs: 5000, stalledWindowMs: 6000 })
    expect(result.activeWindowMs).toBe(5000)
    expect(result.stalledWindowMs).toBe(6000)
  })

  it("rejects stalledWindowMs below activeWindowMs + 1000", () => {
    const result = normalizeOptions({ activeWindowMs: 5000, stalledWindowMs: 5999 })
    expect(result.stalledWindowMs).toBe(6000) // 5000 + 1000
  })

  it("parses showAgent as boolean", () => {
    expect(normalizeOptions({ showAgent: true }).showAgent).toBe(true)
  })

  it("parses showAgent from string 'true'", () => {
    expect(normalizeOptions({ showAgent: "true" }).showAgent).toBe(true)
  })

  it("parses showAgent from string '1'", () => {
    expect(normalizeOptions({ showAgent: "1" }).showAgent).toBe(true)
  })

  it("parses showTool as boolean", () => {
    expect(normalizeOptions({ showTool: false }).showTool).toBe(false)
    expect(normalizeOptions({ showTool: true }).showTool).toBe(true)
  })

  it("parses showTool from string 'false'", () => {
    expect(normalizeOptions({ showTool: "false" }).showTool).toBe(false)
  })

  it("parses showDuration as boolean", () => {
    expect(normalizeOptions({ showDuration: true }).showDuration).toBe(true)
  })

  it("parses showTokens as boolean", () => {
    expect(normalizeOptions({ showTokens: true }).showTokens).toBe(true)
  })

  it("parses showCost as boolean", () => {
    expect(normalizeOptions({ showCost: true }).showCost).toBe(true)
  })

  it("passes through agentColors object", () => {
    const colors = { orchestrator: "red", fixer: "blue" }
    const result = normalizeOptions({ agentColors: colors })
    expect(result.agentColors).toBe(colors)
  })

  it("rejects non-object agentColors", () => {
    expect(normalizeOptions({ agentColors: "oops" as unknown as Record<string, string> }).agentColors).toBeUndefined()
    expect(normalizeOptions({ agentColors: true as unknown as Record<string, string> }).agentColors).toBeUndefined()
    expect(normalizeOptions({ agentColors: null as unknown as Record<string, string> }).agentColors).toBeUndefined()
  })

  it("combines all options together", () => {
    const result = normalizeOptions({
      activeWindowMs: 10000,
      stalledWindowMs: "30000",
      showAgent: "true",
      showDuration: "1",
      showCost: false,
      agentColors: { oracle: "purple" },
    })
    expect(result.activeWindowMs).toBe(10000)
    expect(result.stalledWindowMs).toBe(30000)
    expect(result.showAgent).toBe(true)
    expect(result.showDuration).toBe(true)
    expect(result.showCost).toBe(false)
    expect(result.showTool).toBe(false) // default
    expect(result.agentColors).toEqual({ oracle: "purple" })
  })
})
