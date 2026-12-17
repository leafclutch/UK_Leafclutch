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

const LONDON_CIVIL_PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

function londonParts(date: Date): Record<string, string> {
  return Object.fromEntries(
    LONDON_CIVIL_PARTS.formatToParts(date).map((part) => [part.type, part.value]),
  )
}

/** The Europe/London offset in milliseconds at a given instant. */
function londonOffsetMs(date: Date): number {
  const parts = londonParts(date)
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
  )

  return asUtc - Math.floor(date.getTime() / 60_000) * 60_000
}

/** An ISO instant as the `yyyy-mm-ddTHH:mm` a datetime control shows, in London. */
export function instantToLondonInput(value: string | null | undefined): string {
  if (!value) return ""

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""

  const parts = londonParts(date)
  const hour = String(Number(parts.hour) % 24).padStart(2, "0")

  return `${parts.year}-${parts.month}-${parts.day}T${hour}:${parts.minute}`
}

/** A `yyyy-mm-ddTHH:mm` London civil time as a UTC ISO instant. */
export function londonInputToInstant(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!match) return ""

  const [, year, month, day, hour, minute] = match
  const guess = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute))
  // Correct by the offset at the guess, then at the result, so a wall time on a
  // DST boundary lands on the right side of the transition.
  const corrected = guess - londonOffsetMs(new Date(guess))
  const settled = guess - londonOffsetMs(new Date(corrected))

  return new Date(settled).toISOString()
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
