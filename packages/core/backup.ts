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

interface Section {
  plugin: string
  records: RecordData[]
}

async function encode(data: unknown) {
  return JSON.stringify({ data, sha256: await checksum(data) }, null, 2)
}

async function parse(json: string): Promise<Section[]> {
  try {
    const { data, sha256 } = JSON.parse(json)
    if (!validDate(data.createdAt) || await checksum(data) !== sha256) throw Error()
    const sections = data.version === 1 || data.version === 2 ? [data] : data.version === 3 ? data.sections : null
    if (!Array.isArray(sections) || !sections.length) throw Error()
    const seen = new Set<string>()
    for (const {plugin, records} of sections) {
      if (typeof plugin !== 'string' || seen.has(plugin) || !Array.isArray(records)) throw Error()
      seen.add(plugin)
      const ids = new Set<string>()
      for (const row of records) {
        const dated = Object.hasOwn(row, 'updatedAt')
        if ((dated && (data.version === 1 || !validDate(row.updatedAt)))
          || Object.keys(row).length !== (dated ? 5 : 4) || typeof row.id !== 'string' || !row.id
          || ids.has(row.id) || !validDate(row.date) || typeof row.title !== 'string'
          || typeof row.text !== 'string' || !row.text.trim()) throw Error()
        ids.add(row.id)
      }
    }
    return sections
  } catch {
    throw new Error(invalid)
  }
}

function plan(before: RecordData[], incoming: RecordData[], policy?: BackupPolicy, mode: 'import' | 'merge' = 'import') {
  const modifiedAt = policy?.modifiedAt ?? ((row: RecordData) => row.updatedAt)
  try { incoming.forEach(row => policy?.validate(row)) }
  catch { throw new Error(invalid) }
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
    apply: (storage: Storage) => storage.appendIfUnchanged(before, additions, updates)
  }
}

export function createBackup(plugin: string, storage: Storage, policy?: BackupPolicy) {
  return {
    async exportJSON() {
      const records = await storage.snapshot()
      const version = records.some(row => row.updatedAt !== undefined) ? 2 : 1
      return encode({ version, plugin, createdAt: new Date().toISOString(), records })
    },
    async preview(json: string, mode: 'import' | 'merge' = 'import') {
      const sections = await parse(json)
      if (sections.length !== 1 || sections[0].plugin !== plugin) throw new Error(invalid)
      const {apply, ...counts} = plan(await storage.snapshot(), sections[0].records, policy, mode)
      return { ...counts, confirm: () => apply(storage) }
    }
  }
}

export interface BackupSource {
  name: string
  load(): Promise<{ backupPolicy?: BackupPolicy }>
}

export function createUnifiedBackup(sources: Map<string, BackupSource>, open: (id: string) => Promise<Storage>) {
  async function snapshot(id: string) {
    const storage = await open(id)
    try { return await storage.snapshot() }
    finally { storage.close() }
  }

  return {
    async exportJSON() {
      const sections = await Promise.all([...sources.keys()].map(async plugin =>
        ({ plugin, records: await snapshot(plugin) })))
      if (!sections.length) throw new Error('Nessun archivio disponibile.')
      return encode({ version: 3, createdAt: new Date().toISOString(), sections })
    },
    async preview(json: string, mode: 'import' | 'merge' = 'import') {
      const sections = await parse(json)
      const plans = await Promise.all(sections.map(async ({plugin, records}) => {
        const source = sources.get(plugin)
        if (!source) throw new Error(invalid)
        const {backupPolicy} = await source.load()
        const before = await snapshot(plugin)
        const {apply, ...counts} = plan(before, records, backupPolicy, backupPolicy ? 'merge' : mode)
        return { plugin, name: source.name, before, apply, counts }
      }))
      return {
        mode,
        summaries: plans.map(({plugin, name, counts}) => ({plugin, name, ...counts})),
        async confirm(ids: readonly string[] = plans.map(p => p.plugin)) {
          const selected = plans.filter(p => ids.includes(p.plugin))
          if (!selected.length || selected.length !== ids.length)
            throw new Error('Seleziona uno o più plugin presenti nel backup.')
          // IndexedDB transactions cannot span the separate plugin databases.
          // Check selected archives first, then recheck inside each write transaction.
          for (const {plugin, before} of selected) {
            if (JSON.stringify(await snapshot(plugin)) !== JSON.stringify(before))
              throw new Error('Archivio modificato. Seleziona di nuovo il backup.')
          }
          const completed: string[] = []
          for (const {plugin, name, counts, apply} of selected) {
            if (!counts.added && !counts.updated) continue
            try {
              const storage = await open(plugin)
              try { await apply(storage) }
              finally { storage.close() }
              completed.push(name)
            } catch (error) {
              if (!completed.length) throw error
              throw new Error(`Ripristino parziale. Completato per ${completed.join(', ')}. Errore in ${name}. Seleziona di nuovo il backup per riprovare.`)
            }
          }
        }
      }
    }
  }
}
