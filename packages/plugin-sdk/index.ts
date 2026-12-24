export interface RecordData {
  id: string
  date: string
  updatedAt?: string
  title: string
  text: string
}

export interface Storage {
  get(id: string): Promise<RecordData | undefined>
  put(row: RecordData): Promise<void>
  snapshot(range?: { from: string, to: string }): Promise<RecordData[]>
  appendIfUnchanged(before: RecordData[], rows: RecordData[], updates?: RecordData[]): Promise<void>
  add(row: RecordData): Promise<void>
  replace(row: RecordData): Promise<void>
  remove(id: string): Promise<void>
  list(query: string, limit: number, offset: number): Promise<RecordData[]>
  close(): void
}

export interface BackupPolicy {
  validate(row: RecordData): void
  replace(incoming: RecordData, local: RecordData): boolean
  modifiedAt?(row: RecordData): string | undefined
}

export interface Plugin<T> {
  manifest: { id: string, name: string, version: string, permissions: string[] }
  load(): Promise<{ activate(storage: Storage): T, backupPolicy?: BackupPolicy }>
}
