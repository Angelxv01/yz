import manifest from './manifest.json' with { type: 'json' }

export default { manifest, load: () => import('./tracker.ts') }
