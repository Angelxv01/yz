export interface RecordData {
  id: string
  date: string
  title: string
  text: string
}

export interface Storage {
  snapshot(): Promise<RecordData[]>
  appendIfUnchanged(before: RecordData[], rows: RecordData[]): Promise<void>
  add(row: RecordData): Promise<void>
  replace(row: RecordData): Promise<void>
  remove(id: string): Promise<void>
  list(query: string, limit: number, offset: number): Promise<RecordData[]>
  close(): void
}

export interface Plugin<T> {
  manifest: { id: string, name: string, version: string, permissions: string[] }
  load(): Promise<{ activate(storage: Storage): T }>
}
