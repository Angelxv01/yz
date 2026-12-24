# Note e sottolineature EPUB

Ogni nota conserva la citazione originale nel campo `context`. Il campo `highlightId` indica la sottolineatura attuale. Quando due sottolineature si fondono, tutte le note passano alla sottolineatura risultante conservando le citazioni iniziali.

Il lettore salva le annotazioni in IndexedDB per libro e sezione e le include nel [backup unico](backup-unico.md). Il file originale resta invariato.
