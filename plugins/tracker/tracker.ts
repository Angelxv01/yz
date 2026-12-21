import type { Storage, BackupPolicy } from '../../packages/plugin-sdk/index.ts'
import seed from './flowers.json' with { type: 'json' }

const endpoint = 'https://api.github.com/repos/Petitopia/Planet-Plugin/contents/resources/data-full/flowers.json'
const version = '6d8c68a8aef3de1ef32669405c0cbd36d0945179'
type Catalog = typeof seed
function validate(d: Catalog) {
  const names = new Set(d.flowers.map(f => f.name))
  if (!names.size || names.size !== d.flowerCount || names.size !== d.flowers.length ||
      !d.flowers.every(f => [f.name,f.family,f.colors?.[0]].every(s => typeof s === 'string' && s.trim())) ||
      !d.crossbreed.length || d.crossbreed.length !== d.crossbreedCount ||
      new Set(d.crossbreed.map(p => p.result)).size !== d.crossbreedCount ||
      !d.crossbreed.every(p => Array.isArray(p.parents) && p.parents.length === 2 &&
        [p.result,...p.parents].every(n => names.has(n)))) throw Error('Catalogo non valido')
  return d
}
export const backupPolicy: BackupPolicy = {
  validate(row) {
    if (row.id === 'catalog') validate(JSON.parse(row.text))
    else if (!row.id.startsWith('flower:') || !['0','1'].includes(row.text)) throw Error('Voce non valida')
  },
  replace: (incoming, local) => Date.parse(incoming.date) > Date.parse(local.date),
  modifiedAt: row => row.date
}
export function activate(storage: Storage) {
  const save = (id:string,title:string,text:string) => storage.put({id,title,text,date:new Date().toISOString()})
  return {
    async read() {
      const rows = await storage.snapshot()
      const cache = rows.find(row => row.id === 'catalog')
      const data: Catalog = cache ? validate(JSON.parse(cache.text)) : seed
      const owned = new Set(rows.filter(r => r.id.startsWith('flower:') && r.text === '1').map(r => r.title))
      return {data,owned}
    },
    mark(name:string, checked:boolean) {
      return save('flower:'+name,name,checked?'1':'0')
    },
    async update() {
      const response = await fetch(endpoint,{signal:AbortSignal.timeout(10000),credentials:'omit'})
      if (!response.ok) throw Error()
      const {sha,content} = await response.json()
      const cached = await storage.get('catalog')
      if (sha === (cached?.title ?? version)) return false
      if (!sha || !content) throw Error()
      const next = validate(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(content),c=>c.charCodeAt(0)))))
      const current: Catalog = cached ? JSON.parse(cached.text) : seed
      const names = new Set(next.flowers.map(f=>f.name))
      if (current.flowers.some(f=>!names.has(f.name)) || next.crossbreedCount < current.crossbreedCount) throw Error()
      await save('catalog',sha,JSON.stringify(next))
      return true
    }
  }
}
