const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Europe/London",
})

const DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/London",
})

const SHORT_DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
})

/** A civil or ISO date as `3 Dec 2026`. */
export function formatDate(value: string | null | undefined, fallback = "—"): string {
  if (!value) return fallback

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? fallback : DATE_FORMAT.format(date)
}

/** An ISO timestamp as `3 Dec 2026, 14:05`. */
export function formatDateTime(value: string | null | undefined, fallback = "—"): string {
  if (!value) return fallback

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? fallback : DATE_TIME_FORMAT.format(date)
}

/** A compact timestamp for record metadata: `3 Dec, 14:05`. */
export function formatUpdated(value: string): string {
  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? "" : SHORT_DATE_TIME_FORMAT.format(date)
}

/** A `yyyy-mm-dd` value as a local date, so the calendar never shifts a day. */
export function parseDay(value: string | undefined): Date | undefined {
  if (!value) return undefined

  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return undefined

  return new Date(year, month - 1, day)
}

/** A local date as the `yyyy-mm-dd` string the date pickers store. */
export function toDayValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return `${date.getFullYear()}-${month}-${day}`
}

/** Today's civil date in London, the contract's reference for approval expiry. */
export function londonToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date())
}

/** Whole days from today (London) to a civil date; null when it has no date. */
export function daysLeft(value: string | null | undefined): number | null {
  if (!value) return null

  const end = Date.parse(`${value.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(end)) return null

  const today = Date.parse(`${londonToday()}T00:00:00Z`)
  return Math.round((end - today) / 86_400_000)
}

/** Add whole months to a civil date, clamping to the target month's last day. */
export function addMonths(value: string, months: number): string {
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return ""

  const base = new Date(Date.UTC(year, month - 1 + months, 1))
  const lastDay = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate()
  base.setUTCDate(Math.min(day, lastDay))

  return base.toISOString().slice(0, 10)
}

/** Whole months between two civil dates, rounded to the nearest month. */
export function monthsBetween(from: string, to: string): number {
  const [fromYear, fromMonth, fromDay] = from.split("-").map(Number)
  const [toYear, toMonth, toDay] = to.split("-").map(Number)
  if (!fromYear || !fromMonth || !fromDay || !toYear || !toMonth || !toDay) return 0

  return Math.round((toYear - fromYear) * 12 + (toMonth - fromMonth) + (toDay - fromDay) / 31)
}

/** Half-hour slots for the working-hours and enquiry time pickers. */
export const TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const value = `${String(Math.floor(index / 2)).padStart(2, "0")}:${index % 2 ? "30" : "00"}`
  return { value, label: value }
})

/** Slots plus any off-grid value already stored, so the trigger can show it. */
export function timeOptions(current: string): { value: string; label: string }[] {
  if (!current || TIME_OPTIONS.some((option) => option.value === current)) return TIME_OPTIONS

  return [...TIME_OPTIONS, { value: current, label: current }]
}
