import { annotations, decodeAnnotations } from './annotations.ts'
import type { RecordData, Storage } from '../../packages/plugin-sdk/index.ts'
import { readBook, type Book } from './epub.js'

export interface Position {
  section: number
  offset: number
  end: boolean
}

export function percentage(lengths: number[], { section, offset, end }: Position) {
  const total = lengths.reduce((a,b) => a+b, 0)
  const before = lengths.slice(0,section).reduce((a,b) => a+b, 0)
  const read = before + (end ? lengths[section] : Math.min(offset, lengths[section]))
  return Math.floor(100 * read / total)
}

function decode(row: RecordData): Position {
  const value = JSON.parse(row.text)
  if (!/^[a-f0-9]{64}$/.test(row.id) || typeof value.author !== 'string'
      || typeof value.end !== 'boolean' || !Number.isSafeInteger(value.section) || value.section < 0
      || !Number.isSafeInteger(value.offset) || value.offset < 0
      || !Number.isInteger(value.percent) || value.percent < 0 || value.percent > 100)
    throw Error('Posizione non valida')
  const { section, offset, end } = value
  return { section, offset, end }
}

export const backupPolicy = {
  validate: (row: RecordData) => row.id.startsWith('marks:') ? decodeAnnotations(row) : decode(row),
  replace: (incoming: RecordData, local: RecordData) => Date.parse(incoming.date) > Date.parse(local.date),
  modifiedAt: (row: RecordData) => row.date
}

export function activate(storage: Storage) {
  return {
    readBook,
    ...annotations(storage),
    async resume(id: string) {
      const row = await storage.get(id)
      return row && decode(row)
    },
    save({ id, title, author, lengths }: Book, position: Position) {
      const text = JSON.stringify({ author, ...position, percent: percentage(lengths, position) })
      return storage.put({ id, title, date: new Date().toISOString(), text })
    }
  }
}
