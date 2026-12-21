import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createCore } from '../packages/core/index.ts'
import { openStorage } from '../packages/storage/index.ts'
import epub from '../plugins/epub/index.ts'
import { underline, decodeAnnotations } from '../plugins/epub/annotations.ts'

const text = 'Il tempo è prezioso e non torna indietro.'
const open = () => createCore(() => openStorage(crypto.randomUUID())).register(epub)()
const book = { id:'b'.repeat(64), title:'Libro', author:'Autore', lengths:[50,50] }

test('la fusione collega entrambe le note e conserva i contesti', () => {
  const first = underline([], {start:3,end:8},text,'prima')
  const separate = underline(first,{start:11,end:19},text,'seconda')
  assert.equal(separate.length,2)
  const result = underline(separate,{start:6,end:14},text)
  assert.equal(result.length,1)
  const [item] = result
  assert.equal(text.slice(item.start,item.end),'tempo è prezioso')
  assert.deepEqual(item.notes.map(n => n.context),['tempo','prezioso'])
  assert.ok(item.notes.every(n => n.highlightId === item.id))
  assert.equal(separate[1].notes[0].highlightId,separate[1].id)
  assert.deepEqual(underline(result,{start:5,end:7},text),result)
  assert.equal(underline(result,{start:20,end:21},text).length,1)
})

test('backup delle annotazioni separato dal progresso e dalle altre sezioni', async () => {
  const a = await open(), b = await open()
  const items = underline([],{start:0,end:8},text,'nota')
  await a.api.saveHighlights(book,0,items)
  const point = { section:1, offset:1, end:false }
  await a.api.save(book,point)
  const json = await a.backup.exportJSON()
  const plan = await b.backup.preview(json)
  await plan.confirm()
  assert.deepEqual(await b.api.highlights(book,0),items)
  assert.deepEqual(await b.api.highlights(book,1),[])
  assert.deepEqual(await b.api.resume(book.id),point)
  assert.equal((await b.backup.preview(json)).skipped,2)
  items[0].notes[0].highlightId = 'altro'
  assert.throws(() => decodeAnnotations({id:'marks:'+book.id+':0',text:JSON.stringify(items)}),/Nota non valida/)
  a.close()
  b.close()
})

test('unione EPUB confronta separatamente libri e sezioni e conserva la versione locale a parità di data', async t => {
  t.mock.timers.enable({apis:['Date'],now:1000})
  const a = await open(), b = await open()
  const other = {...book,id:'c'.repeat(64)}
  const localOnly = {...book,id:'d'.repeat(64)}
  const start = {section:0,offset:1,end:false}
  const end = {section:1,offset:10,end:false}
  const local = underline([],{start:3,end:8},text,'locale')
  const incoming = underline([],{start:11,end:19},text,'backup')
  await b.api.save(book,end)
  await b.api.save(localOnly,start)
  await a.api.saveHighlights(book,0,incoming)
  await b.api.saveHighlights(book,1,local)
  await a.api.saveHighlights(other,0,incoming)
  await b.api.saveHighlights(other,0,local)

  t.mock.timers.tick(1000)
  await a.api.save(book,start)
  await a.api.save(other,end)
  await b.api.saveHighlights(book,0,local)
  await a.api.saveHighlights(book,1,[])
  const json = await a.backup.exportJSON()
  const plan = await b.backup.preview(json,'merge')
  assert.deepEqual([plan.added,plan.updated,plan.skipped,plan.conflicts],[1,2,2,1])
  assert.deepEqual(await b.api.resume(book.id),end)
  await plan.confirm()
  assert.deepEqual(await b.api.resume(book.id),start)
  assert.deepEqual(await b.api.resume(other.id),end)
  assert.deepEqual(await b.api.resume(localOnly.id),start)
  assert.deepEqual(await b.api.highlights(book,0),local)
  assert.deepEqual(await b.api.highlights(book,1),[])
  assert.deepEqual(await b.api.highlights(other,0),local)
  assert.equal((await b.backup.preview(json,'merge')).skipped,5)
  a.close()
  b.close()
})
