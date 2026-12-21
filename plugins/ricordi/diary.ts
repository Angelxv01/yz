import type { Storage } from '../../packages/plugin-sdk/index.ts'

type Draft = { title?: string, text: string, date?: Date }

function entry(id: string, draft: Draft) {
  if (!draft.text.trim()) throw new Error('Testo obbligatorio')
  return {
    id,
    updatedAt: new Date().toISOString(),
    text: draft.text,
    title: draft.title?.trim() ?? '',
    date: (draft.date ?? new Date()).toISOString()
  }
}

export function activate(storage: Storage) {
  return {
    async create(draft: Draft) {
      const row = entry(crypto.randomUUID(), draft)
      await storage.add(row)
      return row
    },
    async replace(id: string, draft: Draft & { date: Date }) {
      const row = entry(id, draft)
      await storage.replace(row)
      return row
    },
    remove: storage.remove,
    async list(query = '', limit = 50, offset = 0) {
      if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(offset) || offset < 0)
        throw new RangeError('Pagina non valida')
      return storage.list(query, limit, offset)
    }
  }
}
