import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createCore } from '../packages/core/index.ts'
import { openStorage } from '../packages/storage/index.ts'
import epub from '../plugins/epub/index.ts'
import { percentage } from '../plugins/epub/progress.ts'

const open = () => createCore(() => openStorage(crypto.randomUUID())).register(epub)()
const book = { id:'a'.repeat(64), title:'Libro', author:'Autore', lengths:[100,300] }
const point = { section:1, offset:100, end:false }

test('percentuale ponderata per lunghezza delle sezioni', () => {
  assert.equal(percentage(book.lengths,point),50)
  assert.equal(percentage(book.lengths,{...point,end:true}),100)
})

test('backup dei progressi tra archivi, aggiornamento e importazione ripetuta', async () => {
  const a = await open(), b = await open()
  await a.api.save(book,point)
  const json = await a.backup.exportJSON()
  const plan = await b.backup.preview(json)
  assert.equal(plan.added,1)
  await plan.confirm()
  assert.deepEqual(await b.api.resume(book.id),point)
  assert.equal((await b.backup.preview(json)).skipped,1)
  await new Promise(resolve => setTimeout(resolve,5))
  const latest = {...point,offset:10}
  await a.api.save(book,latest)
  const update = await b.backup.preview(await a.backup.exportJSON())
  assert.equal(update.updated,1)
  await update.confirm()
  assert.equal((await b.backup.preview(json)).skipped,1)
  assert.deepEqual(await b.api.resume(book.id),latest)
  await assert.rejects(b.backup.preview(json.replace('Libro','Test')), /Backup non valido/)
  a.close()
  b.close()
})
