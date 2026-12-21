/** A record another screen owns, shaped for the shared picker dialog. */
export type PickerRecord = {
  id: string
  title: string
  meta: string
  group?: string
}

export type PickerRecords = {
  service: PickerRecord[]
  project: PickerRecord[]
  proof_figure: PickerRecord[]
  testimonial: PickerRecord[]
  media: PickerRecord[]
}
