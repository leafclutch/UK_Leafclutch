"use client"

import { LayoutGroup, motion } from "framer-motion"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { Save, Undo2 } from "lucide-react"
import { useRef, useState, type KeyboardEvent } from "react"
import { TabIndicator } from "@/components/shared/tab-indicator"
import { PageHeader } from "@/components/shared/page-header"
import { RevisionLine } from "@/components/shared/revision-line"
import { InReviewEditDialog } from "@/components/shared/in-review-edit-dialog"
import { UnsavedChangesGuard } from "@/components/shared/unsaved-changes-guard"
import { Button } from "@/components/ui/button"
import { SETTINGS_TABS } from "@/config/settings-fields"
import { FieldGroupForm } from "@/features/content/field-group-form"
import { useActionToast } from "@/hooks/use-action-toast"
import { useInReviewEdit } from "@/hooks/use-in-review-edit"
import { useMediaQuery } from "@/hooks/use-media-query"
import { saveContentDraft } from "@/lib/actions/content"
import type { LoadedSingleton } from "@/lib/api/content"
import { CONTENT_STATE_TONES, contentState, contentStateLabel } from "@/lib/content-state"
import { cloneValues, getFieldValue, isSameValues, setFieldValue } from "@/lib/forms"
import type { SettingsTabId } from "@/lib/types/fields"
import type { FormValues } from "@/lib/types/forms"
import { cn } from "@/lib/utils"

const TAB_IDS = SETTINGS_TABS.map((tab) => tab.id)

type SettingsTab = (typeof SETTINGS_TABS)[number]

function fieldNames(tab: SettingsTab): string[] {
  return tab.groups.flatMap((group) => group.fields.map((field) => field.name))
}

function pick(full: FormValues, names: string[]): FormValues {
  let picked: FormValues = { collection: "site-settings" }

  for (const name of names) {
    const value = getFieldValue(full, name)
    if (value !== undefined) picked = setFieldValue(picked, name, value)
  }

  return picked
}

function splitByTab(full: FormValues): Record<SettingsTabId, FormValues> {
  return Object.fromEntries(
    SETTINGS_TABS.map((tab) => [tab.id, pick(full, fieldNames(tab))]),
  ) as Record<SettingsTabId, FormValues>
}

function isFilled(value: unknown): boolean {
  if (value === undefined || value === null) return false
  if (typeof value === "string") return value.trim().length > 0
  if (Array.isArray(value)) return value.length > 0
  return true
}

function tabComplete(tab: SettingsTab, values: FormValues): boolean {
  return tab.groups.every((group) =>
    group.fields
      .filter((field) => field.required || field.requiredAtPublish)
      .every((field) => isFilled(getFieldValue(values, field.name))),
  )
}

export function SettingsScreen({ settings }: { settings: LoadedSingleton }) {
  const [active, setActive] = useState<SettingsTabId>(TAB_IDS[0] ?? "company")
  const [full, setFull] = useState(() => cloneValues(settings.values))
  const [record, setRecord] = useState(settings.record)
  const [versionId, setVersionId] = useState(settings.record.draft_version_id)
  const [meta, setMeta] = useState({
    revision: settings.record.revision,
    updatedBy: settings.record.updatedBy,
    updatedAt: settings.record.updatedAt,
  })
  const [values, setValues] = useState(() => splitByTab(settings.values))
  const [saved, setSaved] = useState(() => splitByTab(settings.values))
  const [pending, setPending] = useState(false)
  const inReviewEdit = useInReviewEdit()
  const { trackResult } = useActionToast()
  const tabRefs = useRef(new Map<SettingsTabId, HTMLButtonElement>())
  const reduceMotion = useReducedMotion()
  const verticalTabs = useMediaQuery("(min-width: 1024px)")

  const dirty = SETTINGS_TABS.reduce<Record<string, boolean>>((result, tab) => {
    result[tab.id] = !isSameValues(values[tab.id], saved[tab.id])
    return result
  }, {})
  const hasDirty = SETTINGS_TABS.some((tab) => dirty[tab.id])

  async function save(): Promise<boolean> {
    if (pending) return false

    setPending(true)

    // The unsaved-changes guard saves every dirty tab, so merge them all into
    // the single settings record rather than writing only the active tab.
    const nextFull = SETTINGS_TABS.reduce((acc, tab) => ({ ...acc, ...values[tab.id] }), full)
    const result = await trackResult(
      saveContentDraft({
        collection: "site-settings",
        id: settings.record.id,
        data: nextFull,
        expectedVersionId: versionId,
        path: "/settings",
        record,
      }),
      { pending: "Saving settings…", success: "Settings saved" },
    )

    setPending(false)

    if (!result.ok) return false

    inReviewEdit.reset()
    setFull(nextFull)
    setRecord(result.data)
    setVersionId(result.data.draft_version_id)
    setMeta({
      revision: result.data.revision,
      updatedBy: result.data.updatedBy,
      updatedAt: result.data.updatedAt,
    })
    setSaved(splitByTab(nextFull))

    return true
  }

  function discard() {
    setValues((current) => ({ ...current, [active]: cloneValues(saved[active]) }))
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, id: SettingsTabId) {
    const index = TAB_IDS.indexOf(id)
    const forwardKey = verticalTabs ? "ArrowDown" : "ArrowRight"
    const backwardKey = verticalTabs ? "ArrowUp" : "ArrowLeft"
    let nextIndex: number | null = null

    if (event.key === forwardKey) {
      nextIndex = (index + 1) % TAB_IDS.length
    } else if (event.key === backwardKey) {
      nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length
    } else if (event.key === "Home") {
      nextIndex = 0
    } else if (event.key === "End") {
      nextIndex = TAB_IDS.length - 1
    } else {
      return
    }

    event.preventDefault()
    const nextId = TAB_IDS[nextIndex]
    setActive(nextId)
    tabRefs.current.get(nextId)?.focus()
  }

  const activeTab = SETTINGS_TABS.find((tab) => tab.id === active) ?? SETTINGS_TABS[0]
  const state = contentState(record)

  return (
    <div className="mx-auto flex h-full min-h-0 w-full flex-col lg:overflow-hidden">
      <PageHeader
        title={activeTab.title}
        description={activeTab.description}
        badge={contentStateLabel(state)}
        badgeTone={CONTENT_STATE_TONES[state]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!dirty[active] || pending}
              onClick={discard}
            >
              <Undo2 aria-hidden="true" className="size-4" />
              Discard
            </Button>
            <Button
              type="button"
              data-save-primary=""
              aria-keyshortcuts="Control+S Meta+S"
              disabled={!dirty[active] || pending}
              onClick={save}
            >
              <Save aria-hidden="true" className="size-4" />
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        }
        footer={
          <RevisionLine
            revision={meta.revision}
            updatedBy={meta.updatedBy}
            updatedAt={meta.updatedAt}
          />
        }
      />

      <div className="mt-8 grid min-h-0 gap-6 lg:flex-1 lg:grid-cols-[236px_minmax(0,1fr)] lg:items-stretch lg:gap-8">
        <div className="min-w-0 lg:sticky lg:top-24">
          <div className="overflow-x-auto pb-1 lg:overflow-visible lg:pb-0">
            <div
              role="tablist"
              aria-label="Site settings"
              aria-orientation={verticalTabs ? "vertical" : "horizontal"}
              className="flex w-max gap-1 rounded-full border border-border/60 bg-card p-1 shadow-card lg:w-full lg:flex-col lg:rounded-3xl lg:p-2"
            >
              <LayoutGroup id="settings-tabs">
                {SETTINGS_TABS.map((tab) => {
                  const selected = active === tab.id

                  return (
                    <button
                      key={tab.id}
                      ref={(node) => {
                        if (node) tabRefs.current.set(tab.id, node)
                        else tabRefs.current.delete(tab.id)
                      }}
                      id={`settings-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`settings-panel-${tab.id}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActive(tab.id)}
                      onKeyDown={(event) => handleTabKeyDown(event, tab.id)}
                      className={cn(
                        "relative cursor-pointer rounded-full px-4 py-2.5 text-left text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 lg:w-full",
                        selected
                          ? "text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {selected ? <TabIndicator layoutId="settings-tab-pill" /> : null}
                      <span className="relative z-10">{tab.title}</span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute bottom-1 left-1/2 z-10 h-0.75 w-4 -translate-x-1/2 rounded-full lg:top-1/2 lg:bottom-auto lg:left-2 lg:h-4 lg:w-0.75 lg:translate-x-0 lg:-translate-y-1/2",
                          dirty[tab.id]
                            ? "bg-warning"
                            : tabComplete(tab, values[tab.id])
                              ? "bg-success"
                              : "bg-border",
                        )}
                      />
                      <span className="sr-only">
                        {dirty[tab.id]
                          ? "Unsaved changes"
                          : tabComplete(tab, values[tab.id])
                            ? "Complete"
                            : "Incomplete"}
                      </span>
                    </button>
                  )
                })}
              </LayoutGroup>
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <motion.div
            key={active}
            role="tabpanel"
            id={`settings-panel-${active}`}
            aria-labelledby={`settings-tab-${active}`}
            tabIndex={0}
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: "easeOut" }}
            className="outline-none"
          >
            <FieldGroupForm
              groups={activeTab.groups}
              values={values[active]}
              baselineValues={saved[active]}
              idPrefix={`settings-${active}`}
              onChange={(next) => {
                const tab = active
                inReviewEdit.intercept(
                  record.id,
                  record.draft_state === "in_review",
                  next,
                  (value) => setValues((current) => ({ ...current, [tab]: value })),
                )
              }}
            />
          </motion.div>
        </div>
      </div>

      <InReviewEditDialog
        open={inReviewEdit.open}
        onOpenChange={(open) => {
          if (!open) inReviewEdit.cancel()
        }}
        onContinue={inReviewEdit.continueEditing}
      />

      <UnsavedChangesGuard dirty={hasDirty} onSave={save} />
    </div>
  )
}
