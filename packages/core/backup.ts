import type { BackupPolicy, RecordData, Storage } from '../plugin-sdk/index.ts'

const invalid = 'Backup non valido, danneggiato o incompatibile.'
const signature = ({date, title, text}: RecordData) => JSON.stringify([date, title, text])

async function checksum(data: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
}

function validDate(value: unknown) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString() === value
}

async function parse(json: string, plugin: string): Promise<RecordData[]> {
  try {
    const { data, sha256 } = JSON.parse(json)
    if ((data.version !== 1 && data.version !== 2) || data.plugin !== plugin || !validDate(data.createdAt)
      || !Array.isArray(data.records) || await checksum(data) !== sha256) throw Error()
    const ids = new Set<string>()
    for (const row of data.records) {
      const dated = Object.hasOwn(row, 'updatedAt')
      if ((dated && (data.version !== 2 || !validDate(row.updatedAt)))
        || Object.keys(row).length !== (dated ? 5 : 4) || typeof row.id !== 'string' || !row.id
        || ids.has(row.id) || !validDate(row.date) || typeof row.title !== 'string'
        || typeof row.text !== 'string' || !row.text.trim()) throw Error()
      ids.add(row.id)
    }
    return data.records
  } catch {
    throw new Error(invalid)
  }
}

export function createBackup(plugin: string, storage: Storage, policy?: BackupPolicy) {
  const modifiedAt = policy?.modifiedAt ?? ((row: RecordData) => row.updatedAt)
  return {
    async exportJSON() {
      const records = await storage.snapshot()
      const version = records.some(row => row.updatedAt !== undefined) ? 2 : 1
      const data = { version, plugin, createdAt: new Date().toISOString(), records }
      return JSON.stringify({ data, sha256: await checksum(data) }, null, 2)
    },
    async preview(json: string, mode: 'import' | 'merge' = 'import') {
      const incoming = await parse(json, plugin)
      if (policy) {
        try { incoming.forEach(policy.validate) }
        catch { throw new Error(invalid) }
      }
      const before = await storage.snapshot()
      const local = new Map(before.map(row => [row.id, row]))
      const existing = !policy && mode === 'import' ? new Set(before.map(signature)) : undefined
      const updates: RecordData[] = []
      const additions: RecordData[] = []
      let conflicts = 0
      for (const row of incoming) {
        const found = local.get(row.id)
        if (!found) additions.push(row)
        else if (mode === 'merge') {
          const incomingDate = modifiedAt(row)
          const localDate = modifiedAt(found)
          if (incomingDate && localDate && incomingDate !== localDate) {
            if (Date.parse(incomingDate) > Date.parse(localDate)) updates.push(row)
          } else if (signature(row) !== signature(found)) {
            conflicts++
          }
        } else if (policy) {
          if (policy.replace(row, found)) updates.push(row)
        } else if (existing && !existing.has(signature(row))) {
          conflicts++
          additions.push({ ...row, id: crypto.randomUUID() })
        }
      }
      return {
        mode,
        added: additions.length,
        updated: updates.length,
        replaces: (id: string) => updates.some(row => row.id === id),
        conflicts,
        skipped: incoming.length - additions.length - updates.length,
        confirm: () => storage.appendIfUnchanged(before, additions, updates)
      }
    }
  }
}
