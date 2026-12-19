import type { RecordData, Storage } from '../../packages/plugin-sdk/index.ts'
import type { Book } from './epub.js'

export interface Span { start: number, end: number }
export interface Note {
  id: string
  highlightId: string
  context: string
  content: string
  createdAt: string
}
export interface Highlight extends Span {
  id: string
  notes: Note[]
}

export function underline(items: Highlight[], span: Span, text: string, content = '') {
  if (span.start < 0 || span.end > text.length || span.start >= span.end)
    throw Error('Selezione non valida')
  // Treat consecutive words separated only by horizontal spaces as adjacent.
  const gap = (a: number, b: number) => a < b && /[^ \t\u00a0]/.test(text.slice(a,b))
  const before = items.filter(h => gap(h.end,span.start))
  const after = items.filter(h => gap(span.end,h.start))
  const touching = items.slice(before.length,items.length-after.length)
  const id = touching[0]?.id ?? crypto.randomUUID()
  const notes = touching.flatMap(h => h.notes.map(note => ({...note, highlightId:id})))
  if (content.trim()) notes.push({
    id: crypto.randomUUID(), highlightId:id, context:text.slice(span.start,span.end),
    content:content.trim(), createdAt:new Date().toISOString()
  })
  const merged = {
    id, notes,
    start: Math.min(span.start, touching[0]?.start ?? span.start),
    end: Math.max(span.end, touching.at(-1)?.end ?? span.end)
  }
  return [...before, merged, ...after]
}

export function decodeAnnotations(row: RecordData): Highlight[] {
  const items = JSON.parse(row.text)
  const ids = new Set<string>()
  function unique(id: string) {
    if (!id || typeof id !== 'string' || ids.has(id)) throw Error('ID non valido')
    ids.add(id)
  }
  if (!/^marks:[a-f0-9]{64}:(0|[1-9]\d*)$/.test(row.id) || !Array.isArray(items))
    throw Error('Annotazioni non valide')
  let previous = -1
  for (const h of items) {
    unique(h.id)
    if (!Number.isSafeInteger(h.start) || !Number.isSafeInteger(h.end) ||
        h.start <= previous || h.end <= h.start || !Array.isArray(h.notes))
      throw Error('Intervallo non valido')
    previous = h.end
    for (const note of h.notes) {
      unique(note.id)
      if (note.highlightId !== h.id || typeof note.context !== 'string' ||
          typeof note.content !== 'string' || !note.content.trim() ||
          typeof note.createdAt !== 'string' || !Number.isFinite(Date.parse(note.createdAt)))
        throw Error('Nota non valida')
    }
  }
  return items
}

export function annotations(storage: Storage) {
  const key = (book: Book, section: number) => `marks:${book.id}:${section}`
  return {
    async highlights(book: Book, section: number): Promise<Highlight[]> {
      const row = await storage.get(key(book,section))
      return row ? decodeAnnotations(row) : []
    },
    saveHighlights(book: Book, section: number, items: Highlight[]) {
      return storage.put({
        id:key(book,section), title:book.title,
        date:new Date().toISOString(), text:JSON.stringify(items)
      })
    }
  }
}
