import { createBackup } from './backup.ts'
import type { Plugin, Storage } from '../plugin-sdk/index.ts'

// Only bundled, trusted plugins. Permissions describe services, not a sandbox.
export function createCore(openStorage: (id: string) => Promise<Storage>) {
  const registered = new Map<string, Plugin<unknown>['manifest']>()
  return {
    list: () => structuredClone([...registered.values()]),
    register<T>({ manifest, load }: Plugin<T>) {
      const { id } = manifest
      if (registered.has(id)) throw new Error('Plugin già registrato')
      if (!manifest.permissions.includes('storage')) throw new Error('Permesso storage mancante')
      registered.set(id, structuredClone(manifest))
      return async () => {
        const module = await load()
        const storage = await openStorage(id)
        try {
          return { backup: createBackup(id, storage), api: module.activate(storage), close: () => storage.close() }
        } catch (error) {
          storage.close()
          throw error
        }
      }
    }
  }
}
