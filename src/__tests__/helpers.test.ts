import { describe, expect, it } from "vitest"
import { latestTime, readBoolean, readPositiveInt } from "../tui"

describe("latestTime", () => {
  it("returns undefined for no arguments", () => {
    expect(latestTime()).toBeUndefined()
  })

  it("returns the single positive value", () => {
    expect(latestTime(42)).toBe(42)
  })

  it("returns the highest among many values", () => {
    expect(latestTime(10, 50, 30)).toBe(50)
  })

  it("skips undefined values", () => {
    expect(latestTime(undefined, 10, undefined, 30)).toBe(30)
  })

  it("skips zero", () => {
    expect(latestTime(0, 10)).toBe(10)
  })

  it("skips negative numbers", () => {
    expect(latestTime(-1, 10)).toBe(10)
  })

  it("skips non-finite numbers (NaN, Infinity)", () => {
    expect(latestTime(NaN, 10, Infinity)).toBe(10)
  })

  it("returns undefined when all values are invalid", () => {
    expect(latestTime(0, -1, NaN, undefined)).toBeUndefined()
  })

  it("returns undefined for single invalid value", () => {
    expect(latestTime(0)).toBeUndefined()
  })
})

describe("readPositiveInt", () => {
  it("returns the number if positive", () => {
    expect(readPositiveInt(42, 100)).toBe(42)
  })

  it("returns the fallback for undefined", () => {
    expect(readPositiveInt(undefined, 100)).toBe(100)
  })

  it("returns the fallback for null", () => {
    expect(readPositiveInt(null, 100)).toBe(100)
  })

  it("returns the fallback for zero", () => {
    expect(readPositiveInt(0, 100)).toBe(100)
  })

  it("returns the fallback for negative numbers", () => {
    expect(readPositiveInt(-5, 100)).toBe(100)
  })

  it("returns the fallback for NaN", () => {
    expect(readPositiveInt(NaN, 100)).toBe(100)
  })

  it("returns the fallback for Infinity", () => {
    expect(readPositiveInt(Infinity, 100)).toBe(100)
  })

  it("floors float values", () => {
    expect(readPositiveInt(42.9, 100)).toBe(42)
  })

  it("returns fallback for floats that floor to zero", () => {
    expect(readPositiveInt(0.5, 100)).toBe(100) // floor(0.5) = 0 → not > 0 → fallback
    expect(readPositiveInt(0.999, 50)).toBe(50)
  })

  it("parses numeric strings", () => {
    expect(readPositiveInt("42", 100)).toBe(42)
  })

  it("parses float strings and floors", () => {
    expect(readPositiveInt("42.9", 100)).toBe(42)
  })

  it("returns fallback for empty string", () => {
    expect(readPositiveInt("", 100)).toBe(100)
  })

  it("returns fallback for whitespace-only string", () => {
    expect(readPositiveInt("   ", 100)).toBe(100)
  })

  it("returns fallback for non-numeric string", () => {
    expect(readPositiveInt("abc", 100)).toBe(100)
  })

  it("returns fallback for boolean true", () => {
    expect(readPositiveInt(true, 100)).toBe(100)
  })

  it("returns fallback for boolean false", () => {
    expect(readPositiveInt(false, 100)).toBe(100)
  })
})

describe("readBoolean", () => {
  it("returns true for boolean true", () => {
    expect(readBoolean(true, false)).toBe(true)
  })

  it("returns false for boolean false", () => {
    expect(readBoolean(false, true)).toBe(false)
  })

  it("returns true for string 'true'", () => {
    expect(readBoolean("true", false)).toBe(true)
  })

  it("returns false for string 'false'", () => {
    expect(readBoolean("false", true)).toBe(false)
  })

  it("returns true for string '1'", () => {
    expect(readBoolean("1", false)).toBe(true)
  })

  it("returns false for string '0'", () => {
    expect(readBoolean("0", true)).toBe(false)
  })

  it("returns fallback for undefined", () => {
    expect(readBoolean(undefined, true)).toBe(true)
  })

  it("returns fallback for null", () => {
    expect(readBoolean(null, false)).toBe(false)
  })

  it("returns fallback for arbitrary strings", () => {
    expect(readBoolean("yes", true)).toBe(true)
    expect(readBoolean("no", false)).toBe(false)
  })

  it("returns fallback for numbers other than 0/1", () => {
    expect(readBoolean(42, true)).toBe(true)
  })
})
