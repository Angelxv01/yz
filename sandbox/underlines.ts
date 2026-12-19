import type { Highlight, Span } from '../plugins/epub/annotations.ts'

// Measure offsets in the same text stream used by the progress locator.
export function selectedText(chapter: HTMLElement): Span | undefined {
  const root = chapter.getRootNode() as ShadowRoot & { getSelection?(): Selection | null }
  const selection = root.getSelection?.() ?? document.getSelection()
  if (!selection?.rangeCount) return
  const range = selection.getComposedRanges?.({shadowRoots:[root]})[0] ?? selection.getRangeAt(0)
  if (range.collapsed || !chapter.contains(range.startContainer) || !chapter.contains(range.endContainer)) return
  const prefix = document.createRange()
  prefix.selectNodeContents(chapter)
  prefix.setEnd(range.startContainer,range.startOffset)
  let start = prefix.toString().length
  prefix.setEnd(range.endContainer,range.endOffset)
  let end = prefix.toString().length
  const text = chapter.textContent ?? ''
  while (start < end && /\s/.test(text[start])) start++
  while (end > start && /\s/.test(text[end-1])) end--
  if (start < end) return {start,end}
}

// One pass over the chapter, preserving inline elements and internal links.
export function paint(chapter: HTMLElement, items: Highlight[]) {
  for (const mark of chapter.querySelectorAll('mark[data-yz]')) mark.replaceWith(...mark.childNodes)
  chapter.normalize()
  if (!items.length) return
  const walker = document.createTreeWalker(chapter,NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  let base = 0, index = 0
  for (const node of nodes) {
    const limit = base + node.length
    const output = document.createDocumentFragment()
    let cursor = base
    while (index < items.length && items[index].start < limit) {
      const item = items[index]
      const start = Math.max(base,item.start)
      if (start > cursor) output.append(node.data.slice(cursor-base,start-base))
      const mark = document.createElement('mark')
      mark.dataset.yz = item.id
      mark.title = item.notes.length ? 'Apri note' : 'Aggiungi nota'
      mark.textContent = node.data.slice(start-base,item.end-base)
      output.append(mark)
      cursor = Math.min(limit,item.end)
      if (item.end > limit) break
      index++
    }
    if (output.childNodes.length) {
      output.append(node.data.slice(cursor-base))
      node.replaceWith(output)
    }
    base = limit
    if (index === items.length) break
  }
}
