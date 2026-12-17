/**
 * Values held by the generic form renderer.
 *
 * Field definitions describe the shape; these types describe the editable
 * value while a form is open. They stay deliberately loose so the same
 * renderer can serve sections, settings, legal pages and item records.
 */

type FormPrimitive = string | number | boolean | null

export type FormValue = FormPrimitive | FormValue[] | FormValues

export type FormValues = { [key: string]: FormValue }
