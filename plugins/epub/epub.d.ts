export interface Book {
  title: string
  names: string[]
  section(index: number): Promise<DocumentFragment>
}
export function readBook(file: File): Promise<Book>
