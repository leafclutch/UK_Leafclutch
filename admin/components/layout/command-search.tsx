"use client"

import { ArrowRight, ChevronRight, Clock, Search } from "lucide-react"
import { useRouter } from "next/navigation"
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react"
import { useSession } from "@/components/providers/session-provider"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { searchPagesForRole, type SearchChild, type SearchPage } from "@/config/search"
import { cn } from "@/lib/utils"

const KEY_CLASS =
  "inline-flex h-5 min-w-5 items-center justify-center rounded-md border bg-muted px-1 font-sans text-xs font-medium text-muted-foreground"

const RECENTS_KEY = "command-search:recents"
const MAX_RECENTS = 4

type Row = {
  key: string
  title: string
  href: string
  meta: string
  depth: 0 | 1
  groupIndex: number
}

const KEYWORD_LABELS: Record<string, string> = { gdpr: "GDPR", seo: "SEO" }

function sentenceCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function keywordLabel(keyword: string): string {
  return KEYWORD_LABELS[keyword] ?? sentenceCase(keyword)
}

/** Normalize for accent- and case-insensitive matching. */
function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

function isMac(): boolean {
  if (typeof navigator === "undefined") return false
  return /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent)
}

/** Prefix matches score higher than substring matches. */
function score(haystack: string, tokens: string[]): number {
  const text = normalize(haystack)
  let total = 0
  for (const token of tokens) {
    const at = text.indexOf(token)
    if (at === -1) return -1
    total += at === 0 ? 2 : 1
  }
  return total
}

function readRecents(): string[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(RECENTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : []
  } catch {
    return []
  }
}

function writeRecents(href: string): string[] {
  const next = [href, ...getRecentsSnapshot().filter((entry) => entry !== href)].slice(
    0,
    MAX_RECENTS,
  )
  recentsCache = next
  try {
    window.localStorage.setItem(RECENTS_KEY, JSON.stringify(next))
  } catch {
    /* ignore quota / private mode */
  }
  for (const listener of recentListeners) listener()
  return next
}

const recentListeners = new Set<() => void>()
let recentsCache: string[] | null = null
const EMPTY_RECENTS: string[] = []

function subscribeRecents(listener: () => void) {
  recentListeners.add(listener)
  return () => {
    recentListeners.delete(listener)
  }
}

function getRecentsSnapshot(): string[] {
  recentsCache ??= readRecents()
  return recentsCache
}

const getServerRecents = () => EMPTY_RECENTS

const subscribePlatform = () => () => {}
const getPlatform = (): "mac" | "other" => (isMac() ? "mac" : "other")
const getServerPlatform = () => "other" as const

/** Ctrl/⌘ + K palette: a page, then the useful sections and settings inside it. */
export function CommandSearch() {
  const router = useRouter()
  const user = useSession()
  const listboxId = useId()

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const recents = useSyncExternalStore(subscribeRecents, getRecentsSnapshot, getServerRecents)
  const platform = useSyncExternalStore(subscribePlatform, getPlatform, getServerPlatform)

  const inputRef = useRef<HTMLInputElement>(null)
  const pages = useMemo(() => searchPagesForRole(user.role), [user.role])

  /* ---------- filtering ---------- */

  const groups = useMemo(() => {
    const tokens = normalize(query).trim().split(/\s+/).filter(Boolean)
    if (!tokens.length) {
      return pages.slice(0, 6).map((page) => ({ page, children: [] as SearchChild[] }))
    }

    const scored: { page: SearchPage; children: SearchChild[]; score: number }[] = []

    for (const page of pages) {
      const pageScore = score([page.title, page.group].join(" "), tokens)

      const aliasHits = page.keywords
        .map((keyword) => ({ keyword, score: score(keyword, tokens) }))
        .filter((entry) => entry.score >= 0)
        .sort((a, b) => b.score - a.score)

      const aliases: SearchChild[] = aliasHits.map(({ keyword }) => ({
        id: `alias-${page.href}-${keyword}`,
        title: keywordLabel(keyword),
        href: page.href,
        keywords: [],
      }))

      const childHits = page.children
        .map((child) => ({
          child,
          _score: score([child.title, ...child.keywords].join(" "), tokens),
        }))
        .filter((entry) => entry._score >= 0)
        .sort((a, b) => b._score - a._score)

      const childScore = childHits[0]?._score ?? -1
      const bestScore = Math.max(pageScore, aliasHits[0]?.score ?? -1, childScore)

      if (bestScore < 0) continue

      const children = [...aliases, ...childHits.map(({ child }) => child)]
        .filter(
          (child, index, all) =>
            all.findIndex((entry) => normalize(entry.title) === normalize(child.title)) === index,
        )
        .slice(0, 5)

      scored.push({ page, children, score: bestScore })
    }

    return scored.sort((a, b) => b.score - a.score).slice(0, 6)
  }, [pages, query])

  const rows = useMemo<Row[]>(
    () =>
      groups.flatMap(({ page, children }, groupIndex): Row[] => [
        {
          key: page.href,
          title: page.title,
          href: page.href,
          meta: page.group,
          depth: 0,
          groupIndex,
        },
        ...children.map((child): Row => ({
          key: child.id,
          title: child.title,
          href: child.href,
          meta: "",
          depth: 1,
          groupIndex,
        })),
      ]),
    [groups],
  )

  const targets = useMemo(() => {
    const map = new Map<string, { title: string; href: string; meta: string }>()

    for (const page of pages) {
      map.set(page.href, { title: page.title, href: page.href, meta: page.group })
      for (const child of page.children) {
        if (!map.has(child.href)) {
          map.set(child.href, { title: child.title, href: child.href, meta: "" })
        }
      }
    }

    return map
  }, [pages])

  const recentRows = useMemo<Row[]>(() => {
    if (query.trim()) return []

    return recents
      .map((href, index): Row | null => {
        const hit = targets.get(href)
        if (!hit) return null
        return { key: `recent-${index}-${href}`, ...hit, depth: 0, groupIndex: -1 }
      })
      .filter((row): row is Row => row != null)
  }, [query, recents, targets])

  const allRows = useMemo(() => [...rows, ...recentRows], [rows, recentRows])

  const activeRow = allRows[activeIndex]
  const activeGroupIndex = activeRow && activeRow.groupIndex >= 0 ? activeRow.groupIndex : -1

  /* ---------- keyboard: open palette ---------- */

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return
      event.preventDefault()
      setActiveIndex(0)
      setOpen((current) => !current)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  /* ---------- scroll active row into view ---------- */

  useEffect(() => {
    if (!open) return
    const key = activeRow?.key
    if (key) {
      document.getElementById(`${listboxId}-${key}`)?.scrollIntoView({ block: "nearest" })
    }
  }, [activeRow, listboxId, open])

  /* ---------- selection ---------- */

  const choose = useCallback(
    (href: string) => {
      writeRecents(href)
      setOpen(false)
      setQuery("")
      setActiveIndex(0)
      router.push(href)
    },
    [router],
  )

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!allRows.length) return

    if (event.key === "ArrowDown") {
      event.preventDefault()
      setActiveIndex((index) => Math.min(index + 1, allRows.length - 1))
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setActiveIndex((index) => Math.max(index - 1, 0))
    } else if (event.key === "Home") {
      event.preventDefault()
      setActiveIndex(0)
    } else if (event.key === "End") {
      event.preventDefault()
      setActiveIndex(allRows.length - 1)
    } else if (event.key === "Enter") {
      const row = allRows[activeIndex]
      if (!row) return
      event.preventDefault()
      choose(row.href)
    }
  }

  const shortcutLabel = platform === "mac" ? "⌘" : "Ctrl"

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="lg"
        aria-label="Search the admin panel"
        onClick={() => {
          setActiveIndex(0)
          setOpen(true)
        }}
        className="gap-2 px-3 font-normal text-muted-foreground md:w-auto"
      >
        <Search aria-hidden="true" className="size-4 shrink-0" />
        <span className="hidden md:inline">Search anything in the admin panel…</span>
        <span className="ml-auto hidden shrink-0 items-center gap-0.5 md:flex">
          <kbd className={KEY_CLASS}>{shortcutLabel}</kbd>
          <kbd className={KEY_CLASS}>K</kbd>
        </span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="max-w-xl gap-0 overflow-hidden p-2"
          aria-describedby={undefined}
          initialFocus={inputRef}
        >
          <DialogTitle className="sr-only">Search the admin panel</DialogTitle>

          <div className="flex items-center gap-3 border-b px-4">
            <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <Input
              ref={inputRef}
              role="combobox"
              aria-label="Search pages, collections and settings"
              aria-expanded={allRows.length > 0}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={activeRow ? `${listboxId}-${activeRow.key}` : undefined}
              value={query}
              placeholder="Search pages, collections and settings"
              onChange={(event) => {
                setQuery(event.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={handleKeyDown}
              className="h-12 border-0 px-2 text-[15px] shadow-none outline-none focus-visible:ring-0"
            />
            <kbd className={cn(KEY_CLASS, "shrink-0")}>Esc</kbd>
          </div>

          <div
            id={listboxId}
            role="listbox"
            aria-label="Search results"
            className="max-h-[60vh] overflow-y-auto p-2"
          >
            {allRows.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-medium text-foreground">No results</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Nothing matches “{query.trim()}”. Try another term.
                </p>
              </div>
            ) : (
              groups.map(({ page, children }, groupIndex) => {
                const isActiveGroup = activeGroupIndex === groupIndex
                const pageRowIndex = rows.findIndex(
                  (row) => row.depth === 0 && row.groupIndex === groupIndex,
                )
                const pageRow = rows[pageRowIndex]
                const pageActive = pageRowIndex === activeIndex

                return (
                  <div
                    key={page.href}
                    role="group"
                    aria-label={page.title}
                    className={cn(
                      "rounded-2xl p-1 transition-colors",
                      isActiveGroup && "bg-muted/40",
                    )}
                  >
                    {/* Page row — depth 0 */}
                    <div
                      id={`${listboxId}-${pageRow.key}`}
                      role="option"
                      aria-selected={pageActive}
                      tabIndex={-1}
                      onClick={() => choose(pageRow.href)}
                      onMouseMove={() => {
                        if (pageRowIndex !== activeIndex) setActiveIndex(pageRowIndex)
                      }}
                      className={cn(
                        "group flex cursor-pointer items-center gap-2.5 rounded-2xl px-3 py-2 text-[15px] font-medium outline-none",
                        pageActive ? "bg-accent text-accent-foreground" : "text-foreground",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-1.5 shrink-0 rounded-full transition-colors",
                          pageActive ? "bg-accent-foreground/80" : "bg-muted-foreground/40",
                        )}
                      />
                      <span className="min-w-0 flex-1 truncate">{pageRow.title}</span>
                      <span className="shrink-0 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                        {pageRow.meta}
                      </span>
                      <ArrowRight
                        aria-hidden="true"
                        className={cn(
                          "size-3.5 shrink-0 transition-opacity",
                          pageActive ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                        )}
                      />
                    </div>

                    {/* Section rows — depth 1 */}
                    {children.length > 0 && (
                      <ul
                        role="presentation"
                        className="relative mt-0.5 ml-[1.125rem] space-y-0.5 border-l border-border/70 pl-2"
                      >
                        {rows.map((row, index) => {
                          if (row.groupIndex !== groupIndex || row.depth !== 1) return null
                          const isActive = index === activeIndex
                          return (
                            <li key={row.key}>
                              <div
                                id={`${listboxId}-${row.key}`}
                                role="option"
                                aria-selected={isActive}
                                tabIndex={-1}
                                onClick={() => choose(row.href)}
                                onMouseMove={() => {
                                  if (index !== activeIndex) setActiveIndex(index)
                                }}
                                className={cn(
                                  "group flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm outline-none",
                                  isActive
                                    ? "bg-accent text-accent-foreground"
                                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                                )}
                              >
                                <ChevronRight
                                  aria-hidden="true"
                                  className={cn(
                                    "size-3 shrink-0 transition-transform",
                                    isActive
                                      ? "translate-x-0.5 text-accent-foreground"
                                      : "text-muted-foreground/60",
                                  )}
                                />
                                <span className="min-w-0 flex-1 truncate">{row.title}</span>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )
              })
            )}

            {recentRows.length > 0 && (
              <div role="group" aria-label="Recent" className="mt-1 border-t border-border/70 pt-1">
                <p
                  aria-hidden="true"
                  className="px-3 py-1 text-xs font-medium tracking-wider text-muted-foreground uppercase"
                >
                  Recent
                </p>
                {recentRows.map((row, index) => {
                  const isActive = rows.length + index === activeIndex

                  return (
                    <div
                      key={row.key}
                      id={`${listboxId}-${row.key}`}
                      role="option"
                      aria-selected={isActive}
                      tabIndex={-1}
                      onClick={() => choose(row.href)}
                      onMouseMove={() => {
                        const next = rows.length + index
                        if (next !== activeIndex) setActiveIndex(next)
                      }}
                      className={cn(
                        "group flex cursor-pointer items-center gap-2.5 rounded-full px-3 py-2 text-sm outline-none",
                        isActive
                          ? "bg-accent text-accent-foreground"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      )}
                    >
                      <Clock aria-hidden="true" className="size-3.5 shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{row.title}</span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t bg-muted/40 px-3 py-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <kbd className={KEY_CLASS}>↑</kbd>
              <kbd className={KEY_CLASS}>↓</kbd>
              <span>to navigate</span>
            </div>
            <div className="flex items-center gap-1.5">
              <kbd className={KEY_CLASS}>↵</kbd>
              <span>to open</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
