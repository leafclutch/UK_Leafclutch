/** Trim to `length` characters, ending with an ellipsis when the value is cut. */
export function trim(value: string, length = 70): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value
}
