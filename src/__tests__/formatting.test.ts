import { describe, expect, it } from "vitest"
import { formatAgo, formatCost, formatDuration, formatTokens, truncate } from "../tui"

describe("formatDuration", () => {
  it('returns "0s" for negative values', () => {
    expect(formatDuration(-1)).toBe("0s")
  })

  it('returns "0s" for zero', () => {
    expect(formatDuration(0)).toBe("0s")
  })

  it("formats seconds under 1 minute", () => {
    expect(formatDuration(1)).toBe("0s")
    expect(formatDuration(999)).toBe("0s")
    expect(formatDuration(1000)).toBe("1s")
    expect(formatDuration(59000)).toBe("59s")
  })

  it("formats minutes under 1 hour", () => {
    expect(formatDuration(60000)).toBe("1m 0s")
    expect(formatDuration(61000)).toBe("1m 1s")
    expect(formatDuration(3599000)).toBe("59m 59s")
  })

  it("formats hours", () => {
    expect(formatDuration(3600000)).toBe("1h 0m")
    expect(formatDuration(3661000)).toBe("1h 1m")
    expect(formatDuration(7200000)).toBe("2h 0m")
  })

  it("handles large hour values", () => {
    expect(formatDuration(36600000)).toBe("10h 10m")
  })
})

describe("formatTokens", () => {
  it('returns "0" for zero', () => {
    expect(formatTokens(0)).toBe("0")
  })

  it("returns the number as string for < 1000", () => {
    expect(formatTokens(1)).toBe("1")
    expect(formatTokens(999)).toBe("999")
  })

  it("formats thousands with 1 decimal", () => {
    expect(formatTokens(1000)).toBe("1.0k")
    expect(formatTokens(1500)).toBe("1.5k")
    expect(formatTokens(9999)).toBe("10.0k")
    expect(formatTokens(999949)).toBe("999.9k")
  })

  it("formats millions with 1 decimal", () => {
    expect(formatTokens(1000000)).toBe("1.0M")
    expect(formatTokens(1500000)).toBe("1.5M")
    expect(formatTokens(1000000000)).toBe("1000.0M")
  })
})

describe("formatCost", () => {
  it('formats zero as "¢0"', () => {
    expect(formatCost(0)).toBe("¢0")
  })

  it("formats sub-dollar amounts in cents", () => {
    expect(formatCost(0.01)).toBe("¢1")
    expect(formatCost(0.5)).toBe("¢50")
    expect(formatCost(0.99)).toBe("¢99")
  })

  it("rounds sub-cent values", () => {
    expect(formatCost(0.005)).toBe("¢1")
    expect(formatCost(0.0049)).toBe("¢0")
  })

  it("formats dollar amounts with 2 decimals", () => {
    expect(formatCost(1)).toBe("$1.00")
    expect(formatCost(1.5)).toBe("$1.50")
    expect(formatCost(1.234)).toBe("$1.23")
    expect(formatCost(99.99)).toBe("$99.99")
  })

  it("handles large dollar amounts", () => {
    expect(formatCost(1000)).toBe("$1000.00")
  })
})

describe("truncate", () => {
  it("returns the string unchanged if shorter than maxLen", () => {
    expect(truncate("hello", 10)).toBe("hello")
  })

  it("returns the string unchanged if equal to maxLen", () => {
    expect(truncate("hello", 5)).toBe("hello")
  })

  it("truncates with ellipsis if longer", () => {
    expect(truncate("hello world", 8)).toBe("hello w…")
  })

  it("truncates at maxLen-1 and appends ellipsis", () => {
    expect(truncate("abc", 2)).toBe("a…")
  })

  it("handles empty string", () => {
    expect(truncate("", 5)).toBe("")
  })
})

describe("formatAgo", () => {
  it('returns "just now" for 0', () => {
    expect(formatAgo(0)).toBe("just now")
  })

  it('returns "just now" for < 5 seconds', () => {
    expect(formatAgo(1)).toBe("just now")
    expect(formatAgo(4999)).toBe("just now")
  })

  it("formats 5+ seconds", () => {
    expect(formatAgo(5000)).toBe("5s ago")
    expect(formatAgo(30000)).toBe("30s ago")
    expect(formatAgo(59000)).toBe("59s ago")
  })

  it("formats minutes", () => {
    expect(formatAgo(60000)).toBe("1m ago")
    expect(formatAgo(120000)).toBe("2m ago")
    expect(formatAgo(3599000)).toBe("59m ago")
  })

  it("formats hours", () => {
    expect(formatAgo(3600000)).toBe("1h ago")
    expect(formatAgo(7200000)).toBe("2h ago")
    expect(formatAgo(86399000)).toBe("23h ago")
  })

  it("formats days", () => {
    expect(formatAgo(86400000)).toBe("1d ago")
    expect(formatAgo(172800000)).toBe("2d ago")
  })
})
