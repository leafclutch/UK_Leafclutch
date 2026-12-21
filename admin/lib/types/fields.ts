/**
 * Field definitions that drive the generic form renderer.
 *
 * A registry entry describes what the editor sees and which rule the backend
 * already enforces. It does not hold values, fetch data or render anything.
 */

import type { LucideIcon } from "lucide-react"

import type {
  BlockKind,
  ContentKind,
  MediaRole,
  SectionItemKind,
  SectionKey,
  SectionTypeByKey,
} from "./content"

type FieldCondition = {
  field: string
  is: "set" | "empty" | "true" | "false"
}

export type FieldOption = {
  value: string
  label: string
}

/** One tile in a `choice` field, with the permissions it grants. */
export type ChoiceOption = FieldOption & {
  icon?: LucideIcon
  /** Bullet points listed under the tiles while this option is selected. */
  details?: readonly string[]
}

type BaseField = {
  name: string
  label: string
  help?: string
  required?: boolean
  requiredAtPublish?: boolean
  requiredWhen?: FieldCondition
  readOnly?: boolean
}

export type TextField = BaseField & {
  control: "text" | "textarea" | "email" | "url" | "date" | "number"
  maxLength?: number
  minLength?: number
  min?: number
  max?: number
  step?: number
  rows?: number
  placeholder?: string
  defaultValue?: string
}

type FixedTextField = BaseField & {
  control: "fixed-text"
  value: string
}

type FixedLinkField = BaseField & {
  control: "fixed-link"
  href: string
}

/** A label and target pair, stored as null when the button is not used. */
export type ActionLinkField = BaseField & {
  control: "action-link"
  labelMaxLength?: number
  hrefPlaceholder?: string
  /** When true, the editor can add and remove the whole link. */
  optional?: boolean
}

/** A read-only explanatory note, optionally linking to the owning screen. */
type NoteField = BaseField & {
  control: "note"
  text: string
  link?: { href: string; label: string }
}

type SwitchField = BaseField & {
  control: "switch"
  defaultValue?: boolean
  /** The word shown while the switch is on, for example "Active". */
  onLabel?: string
  /** The word shown while the switch is off, for example "Disabled". */
  offLabel?: string
  /** The stored boolean is the negative of the switch state (for a `disabled` flag). */
  invert?: boolean
}

/** A small exclusive set rendered as tiled choices, with the selected one's details listed. */
type ChoiceField = BaseField & {
  control: "choice"
  options: readonly ChoiceOption[]
  defaultValue?: string
}

/** A two-state field rendered as a switch, storing one of two string values. */
type ToggleField = BaseField & {
  control: "toggle"
  off: FieldOption
  on: FieldOption
  defaultValue?: string
}

type SelectField = BaseField & {
  control: "select"
  options: readonly FieldOption[]
  defaultValue?: string
}

export type StringListField = BaseField & {
  control: "string-list"
  minItems?: number
  maxItems?: number
  itemMaxLength?: number
  itemLabel?: string
  addLabel?: string
}

/** Seven fixed rows of opening hours, stored as `WorkingHour[]`. */
export type WorkingHoursField = BaseField & {
  control: "working-hours"
}

/** A picker over records that live on their own screen (services, projects…). */
export type SectionItemsField = BaseField & {
  control: "section-items"
  itemKind: SectionItemKind
  minItems?: number
  maxItems?: number
  order: "array" | "sort_order"
}

/** A single-record picker, for a parent link such as a service's group. */
export type RecordPickerField = BaseField & {
  control: "record-picker"
  itemKind: ContentKind
}

export type RecordListField = BaseField & {
  control: "record-list"
  minItems?: number
  maxItems?: number
  exactItems?: number
  itemLabel: string
  reorderable?: boolean
  /** Show the count rule as a warning, never as a publish blocker. */
  warningOnly?: boolean
  fields: readonly FieldDefinition[]
}

export type MediaField = BaseField & {
  control: "media"
  maxItems: 1
  mediaRole?: MediaRole
}

type MediaListField = BaseField & {
  control: "media-list"
  minItems?: number
  maxItems?: number
  mediaRole?: MediaRole
  requiresAlt: true
}

/** A computed list, read at request time and never stored on the version. */
type ReadOnlyListField = BaseField & {
  control: "read-only-list"
  source: "published_service_titles"
}

type BlockListField = BaseField & {
  control: "block-list"
  minItems?: number
  blockKinds?: readonly BlockKind[]
}

export type FieldDefinition =
  | TextField
  | FixedTextField
  | FixedLinkField
  | ActionLinkField
  | NoteField
  | SwitchField
  | ToggleField
  | SelectField
  | ChoiceField
  | StringListField
  | WorkingHoursField
  | SectionItemsField
  | RecordPickerField
  | RecordListField
  | MediaField
  | MediaListField
  | ReadOnlyListField
  | BlockListField

export type FieldControl = FieldDefinition["control"]

export type FieldGroup = {
  title: string
  description?: string
  fields: readonly FieldDefinition[]
}

export type SectionDefinition<K extends SectionKey = SectionKey> = {
  key: K
  type: SectionTypeByKey[K]
  title: string
  description: string
  groups: readonly FieldGroup[]
}

export type SettingsTabId = "company" | "contact" | "registration" | "hours" | "footer" | "seo"

export type SettingsTab = {
  id: SettingsTabId
  title: string
  description: string
  groups: readonly FieldGroup[]
}
