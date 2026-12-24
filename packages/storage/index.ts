import { openDB } from 'idb'
import type { Storage } from '../plugin-sdk/index.ts'

export async function openStorage(pluginId: string): Promise<Storage> {
  const db = await openDB('yz.' + pluginId, 1, {
    upgrade(db) {
      db.createObjectStore('records', { keyPath: 'id' }).createIndex('date', 'date')
    }
  })
  return {
    get: id => db.get('records', id),
    async put(row) { await db.put('records', row) },
    snapshot: range => db.getAll('records', range && IDBKeyRange.bound(range.from,range.to)),
    async appendIfUnchanged(before, rows, updates = []) {
      const tx = db.transaction('records', 'readwrite')
      const current = await tx.store.getAll()
      if (JSON.stringify(current) !== JSON.stringify(before)) {
        throw new Error('Archivio modificato. Seleziona di nuovo il backup.')
      }
      await Promise.all([tx.done, ...rows.map(row => tx.store.add(row)), ...updates.map(row => tx.store.put(row))])
    },
    async add(row) { await db.add('records', row) },
    async replace(row) {
      const tx = db.transaction('records', 'readwrite')
      if (await tx.store.getKey(row.id) === undefined) throw new Error('Voce inesistente')
      await tx.store.put(row)
      await tx.done
    },
    remove: id => db.delete('records', id),
    async list(query, limit, offset) {
      const needle = query.trim().toLowerCase()
      const index = db.transaction('records').store.index('date')
      let cursor = await index.openCursor(null, 'prev')
      const rows = []
      while (cursor) {
        const row = cursor.value
        if (!needle || row.title.toLowerCase().includes(needle) || row.text.toLowerCase().includes(needle)) {
          if (offset > 0) offset--
          else rows.push(row)
          if (rows.length === limit) break
        }
        cursor = await cursor.continue()
      }
      return rows
    },
    close: () => db.close()
  }
}
