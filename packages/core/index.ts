import { createBackup, createUnifiedBackup, type BackupSource } from './backup.ts'
import type { Plugin, Storage } from '../plugin-sdk/index.ts'

// Only bundled, trusted plugins. Permissions describe services, not a sandbox.
export function createCore(openStorage: (id: string) => Promise<Storage>) {
  const sources = new Map<string, BackupSource>()
  const registered = new Map<string, Plugin<unknown>['manifest']>()
  function add(manifest: Plugin<unknown>['manifest']) {
    if (registered.has(manifest.id)) throw new Error('Plugin già registrato')
    registered.set(manifest.id, structuredClone(manifest))
  }
  return {
    backup: createUnifiedBackup(sources, openStorage),
    registerStateless<T>({ manifest, load }: { manifest: Plugin<T>['manifest'], load(): Promise<T> }) {
      if (manifest.permissions.length) throw new Error('Permessi non previsti')
      add(manifest)
      return load
    },
    list: () => structuredClone([...registered.values()]),
    register<T>({ manifest, load }: Plugin<T>) {
      const { id } = manifest
      if (!manifest.permissions.includes('storage')) throw new Error('Permesso storage mancante')
      add(manifest)
      sources.set(id, { name: manifest.name, load })
      return async () => {
        const module = await load()
        const storage = await openStorage(id)
        try {
          return { backup: createBackup(id, storage, module.backupPolicy), api: module.activate(storage), close: () => storage.close() }
        } catch (error) {
          storage.close()
          throw error
        }
      }
    }
  }
}
