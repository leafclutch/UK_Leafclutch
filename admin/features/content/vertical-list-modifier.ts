import type { Modifier } from "@dnd-kit/core"

/**
 * Keep a dragged row inside its list card.
 *
 * Clamp Y to the list bounds (accounting for the drag-overlay offset) so the
 * dragged row never visually overlaps neighbours outside the viewport.
 */
export function clampToVerticalList(getList: () => HTMLElement | null): Modifier {
  return ({ transform, draggingNodeRect }) => {
    const list = getList()?.getBoundingClientRect()
    if (!draggingNodeRect || !list) return { ...transform, x: 0 }

    const minY = list.top - draggingNodeRect.top
    const maxY = list.bottom - draggingNodeRect.bottom

    return { ...transform, x: 0, y: Math.min(Math.max(transform.y, minY), maxY) }
  }
}
