export interface Book {
  id: string
  author: string
  lengths: number[]
  title: string
  names: string[]
  section(index: number): Promise<DocumentFragment>
}
export function readBook(file: File): Promise<Book>
