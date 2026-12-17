import type { FormValue, FormValues } from "@/lib/types/forms"

export function isFormValues(value: FormValue | undefined): value is FormValues {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function asFormValues(value: FormValue | undefined): FormValues {
  return isFormValues(value) ? value : {}
}

export function asFormValueArray(value: FormValue | undefined): FormValue[] {
  return Array.isArray(value) ? value : []
}

export function asString(value: FormValue | undefined, fallback = ""): string {
  return typeof value === "string" ? value : fallback
}

/** Inputs need a string even when the stored value is a number. */
export function asInputValue(value: FormValue | undefined): string {
  if (typeof value === "string") return value
  if (typeof value === "number") return String(value)
  return ""
}

export function asNumber(value: FormValue | undefined, fallback = 0): number {
  return typeof value === "number" ? value : fallback
}

export function asBoolean(value: FormValue | undefined, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback
}

export function asStringArray(value: FormValue | undefined): string[] {
  return asFormValueArray(value).filter((entry): entry is string => typeof entry === "string")
}

export function cloneValues<T extends FormValues>(values: T): T {
  return structuredClone(values)
}

/** Read a field by name, following dots into nested payloads. */
export function getFieldValue(values: FormValues, path: string): FormValue | undefined {
  const [head, ...rest] = path.split(".")
  if (rest.length === 0) return values[head]

  const nested = values[head]
  return isFormValues(nested) ? getFieldValue(nested, rest.join(".")) : undefined
}

/** Write a field by name, creating the nested payloads on the way down. */
export function setFieldValue(values: FormValues, path: string, value: FormValue): FormValues {
  const [head, ...rest] = path.split(".")
  if (rest.length === 0) return { ...values, [head]: value }

  return { ...values, [head]: setFieldValue(asFormValues(values[head]), rest.join("."), value) }
}

export function isSameValues(left: FormValues, right: FormValues): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}
