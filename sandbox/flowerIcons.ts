/// <reference types="vite/client" />
import seed from '../plugins/tracker/flowers.json' with { type: 'json' }

const files = import.meta.glob<string>('../plugins/tracker/icons/*.webp', {
  eager: true, import: 'default', query: '?inline'
})

// Pair bundled images with the original catalog, even if a refresh reorders IDs.
const icons = new Map(seed.flowers.map(f => [
  f.name, files[`../plugins/tracker/icons/${f.id}.webp`]
]))

export function flowerIcon(name: string) {
  return icons.get(name)
}
