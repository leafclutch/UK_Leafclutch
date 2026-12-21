import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  addMonths,
  daysLeft,
  formatDate,
  formatDateTime,
  formatUpdated,
  instantToLondonInput,
  londonInputToInstant,
  monthsBetween,
  TIME_OPTIONS,
  timeOptions,
} from "@/lib/time"

// Noon UTC on 3 December 2026; London is on GMT in December.
const NOW = new Date("2026-12-03T12:00:00Z")

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("date formatting", () => {
  it("formats an ISO timestamp in London time", () => {
    expect(formatDate("2026-12-03T09:30:00Z")).toBe("3 Dec 2026")
    expect(formatDateTime("2026-12-03T09:30:00Z")).toBe("3 Dec 2026, 09:30")
  })

  it("applies British Summer Time in July", () => {
    expect(formatDateTime("2026-07-03T09:30:00Z")).toBe("3 Jul 2026, 10:30")
  })

  it("uses the fallback for a missing or unparseable value", () => {
    expect(formatDate(null)).toBe("—")
    expect(formatDate(undefined)).toBe("—")
    expect(formatDate("not a date")).toBe("—")
    expect(formatDate("", "unknown")).toBe("unknown")
    expect(formatDateTime("nope")).toBe("—")
  })

  it("returns an empty string from formatUpdated when the timestamp is invalid", () => {
    expect(formatUpdated("2026-12-03T09:30:00Z")).toBe("3 Dec, 09:30")
    expect(formatUpdated("nope")).toBe("")
  })
})

describe("daysLeft", () => {
  it("counts whole days from today in London", () => {
    expect(daysLeft("2026-12-03")).toBe(0)
    expect(daysLeft("2026-12-10")).toBe(7)
    expect(daysLeft("2026-11-30")).toBe(-3)
  })

  it("ignores any time part of the value", () => {
    expect(daysLeft("2026-12-10T23:59:00Z")).toBe(7)
  })

  it("returns null when there is no usable date", () => {
    expect(daysLeft(null)).toBeNull()
    expect(daysLeft("")).toBeNull()
  })
})

describe("addMonths", () => {
  it("adds whole months to a civil date", () => {
    expect(addMonths("2026-12-03", 1)).toBe("2027-01-03")
    expect(addMonths("2026-12-03", 12)).toBe("2027-12-03")
  })

  it("clamps to the last day of a shorter target month", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28")
    expect(addMonths("2026-03-31", 1)).toBe("2026-04-30")
  })

  it("clamps a leap day into a non-leap February", () => {
    expect(addMonths("2028-02-29", 12)).toBe("2029-02-28")
  })

  it("returns an empty string for a malformed date", () => {
    expect(addMonths("", 1)).toBe("")
    expect(addMonths("2026-12", 1)).toBe("")
  })
})

describe("monthsBetween", () => {
  it("rounds to the nearest whole month", () => {
    expect(monthsBetween("2026-01-01", "2026-12-01")).toBe(11)
    expect(monthsBetween("2026-01-01", "2026-12-28")).toBe(12)
  })

  it("returns zero for a malformed date", () => {
    expect(monthsBetween("", "2026-12-01")).toBe(0)
    expect(monthsBetween("2026-01-01", "x")).toBe(0)
  })
})

describe("timeOptions", () => {
  it("offers half-hour slots for a full day", () => {
    expect(TIME_OPTIONS).toHaveLength(48)
    expect(TIME_OPTIONS[0]).toEqual({ value: "00:00", label: "00:00" })
    expect(TIME_OPTIONS.at(-1)).toEqual({ value: "23:30", label: "23:30" })
  })

  it("keeps an off-grid stored value selectable", () => {
    expect(timeOptions("09:15")).toContainEqual({ value: "09:15", label: "09:15" })
  })

  it("does not duplicate a value already on the grid", () => {
    expect(timeOptions("09:00")).toHaveLength(48)
    expect(timeOptions("")).toHaveLength(48)
  })
})

describe("Europe/London instants", () => {
  it("shows a stored instant as London civil time, BST and GMT", () => {
    // 1 July is BST (+1); 3 December is GMT (+0).
    expect(instantToLondonInput("2026-07-01T09:00:00Z")).toBe("2026-07-01T10:00")
    expect(instantToLondonInput("2026-12-03T09:00:00Z")).toBe("2026-12-03T09:00")
  })

  it("converts a London civil time back to the matching instant", () => {
    expect(londonInputToInstant("2026-07-01T10:00")).toBe("2026-07-01T09:00:00.000Z")
    expect(londonInputToInstant("2026-12-03T09:00")).toBe("2026-12-03T09:00:00.000Z")
  })

  it("round-trips an instant without an hour shift", () => {
    const summer = "2026-07-01T09:00:00.000Z"
    const winter = "2026-12-03T09:00:00.000Z"

    expect(londonInputToInstant(instantToLondonInput(summer))).toBe(summer)
    expect(londonInputToInstant(instantToLondonInput(winter))).toBe(winter)
  })

  it("treats an absent or unparseable value as empty", () => {
    expect(instantToLondonInput(null)).toBe("")
    expect(instantToLondonInput("nonsense")).toBe("")
    expect(londonInputToInstant("")).toBe("")
  })
})
