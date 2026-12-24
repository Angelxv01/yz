import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createCore } from '../packages/core/index.ts'
import { openStorage } from '../packages/storage/index.ts'
import ricordi from '../plugins/ricordi/index.ts'
import tracker from '../plugins/tracker/index.ts'
import fitness from '../plugins/fitness/index.ts'
import { blank, monday, shift } from '../plugins/fitness/log.ts'
import epub from '../plugins/epub/index.ts'
import { underline } from '../plugins/epub/annotations.ts'

function device(t) {
  const prefix = crypto.randomUUID()
  const core = createCore(id => openStorage(prefix + id))
  core.registerStateless({manifest:{id:'empty',name:'Empty',permissions:[]}, load:async () => ({})})
  const diary = core.register(ricordi)
  const reader = core.register(epub)
  const album = core.register(tracker)
  const journal = core.register(fitness)
  async function open(plugin) {
    const session = await plugin()
    t.after(session.close)
    return session
  }
  return {backup:core.backup, diary:() => open(diary), reader:() => open(reader), album:() => open(album), journal:() => open(journal)}
}

const book = { id:'a'.repeat(64), title:'Libro', author:'Autore', lengths:[50] }
const point = { section:0, offset:1, end:false }

test('backup unico senza attivare i plugin di destinazione, anteprima e reimportazione', async t => {
  const a = device(t), b = device(t)
  const diary = await a.diary(), reader = await a.reader()
  const row = await diary.api.create({text:'Città'})
  const marks = underline([],{start:0,end:4},'Una frase','nota')
  await reader.api.save(book,point)
  await reader.api.saveHighlights(book,0,marks)
  const album = await a.album(), journal = await a.journal()
  const [first,second] = (await album.api.read()).data.flowers.map(f => f.name)
  await album.api.mark(first,true)
  await album.api.mark(second,false)
  const week = monday(), next = shift(week,7)
  const sessions = [{id:'swim',day:5,name:'Nuoto'}]
  const sheet = {...blank(),notes:'Prova',steps:5000}
  await journal.api.save(week,sheet)
  await journal.api.schedule(next,sessions)
  const json = await a.backup.exportJSON()
  const plan = await b.backup.preview(json)
  assert.deepEqual(plan.summaries.map(s => [s.name,s.added]),[['Ricordi',1],['EPUB',2],['Tracker',2],['Fitness',2]])
  const target = await b.diary(), books = await b.reader()
  assert.deepEqual(await target.api.list(),[])
  assert.equal(await books.api.resume(book.id),undefined)
  await plan.confirm()
  assert.deepEqual(await target.api.list(),[row])
  assert.deepEqual(await books.api.resume(book.id),point)
  assert.deepEqual(await books.api.highlights(book,0),marks)
  const flowers = await b.album(), weeks = await b.journal()
  assert.deepEqual((await flowers.api.read()).owned,new Set([first]))
  assert.deepEqual(await weeks.api.read(week),sheet)
  assert.deepEqual(await weeks.api.read(next),blank(sessions))
  assert.deepEqual((await b.backup.preview(json)).summaries.map(s => s.skipped),[1,2,2,2])
  await target.api.replace(row.id,{text:'locale'})
  const merge = await b.backup.preview(json)
  assert.equal(merge.summaries[0].conflicts,1)
  await merge.confirm()
  assert.equal((await target.api.list()).length,2)
})

test('importa i JSON individuali solo nel plugin corrispondente', async t => {
  const a = device(t), b = device(t)
  const diary = await a.diary(), reader = await a.reader()
  await diary.api.create({text:'locale'})
  await reader.api.save(book,point)
  for (const session of [reader,diary,await a.album(),await a.journal()]) {
    const plan = await b.backup.preview(await session.backup.exportJSON())
    assert.equal(plan.summaries.length,1)
    await plan.confirm()
  }
  assert.deepEqual(await (await b.diary()).api.list(),await diary.api.list())
  assert.deepEqual(await (await b.reader()).api.resume(book.id),point)
})

test('file alterato, plugin sconosciuto o duplicato, progressi non validi e anteprima scaduta', async t => {
  const a = device(t), b = device(t)
  await (await a.diary()).api.create({text:'diario'})
  const json = await a.backup.exportJSON()
  await assert.rejects(b.backup.preview(json.replace('diario','altro')),/Backup non valido/)
  for (const change of [
    sections => sections[1].plugin = 'sconosciuto',
    sections => sections.push(sections[0]),
    sections => sections[1].records = sections[0].records
  ]) {
    const { data } = JSON.parse(json)
    change(data.sections)
    const sha256 = createHash('sha256').update(JSON.stringify(data)).digest('hex')
    await assert.rejects(b.backup.preview(JSON.stringify({data,sha256})),/Backup non valido/)
  }
  const plan = await b.backup.preview(json)
  await (await b.reader()).api.save(book,point)
  await assert.rejects(plan.confirm(),/Archivio modificato/)
  assert.deepEqual(await (await b.diary()).api.list(),[])
})

test('un errore sul secondo archivio segnala il ripristino parziale e consente di riprovare', async t => {
  const a = device(t)
  await (await a.diary()).api.create({text:'diario'})
  await (await a.reader()).api.save(book,point)
  const json = await a.backup.exportJSON()
  const prefix = crypto.randomUUID()
  let fail = true
  const b = createCore(async id => {
    const db = await openStorage(prefix + id)
    if (fail && id === 'epub') db.appendIfUnchanged = async () => { throw Error('Spazio esaurito') }
    return db
  })
  b.register(ricordi)
  b.register(epub)
  b.register(tracker)
  b.register(fitness)
  const plan = await b.backup.preview(json)
  await assert.rejects(plan.confirm(),/Ripristino parziale.*Ricordi.*EPUB/)
  fail = false
  const retry = await b.backup.preview(json)
  assert.deepEqual(retry.summaries.map(s => s.added),[0,1,0,0])
  await retry.confirm()
  assert.deepEqual((await b.backup.preview(json)).summaries.map(s => s.skipped),[1,1,0,0])
})

test('la selezione esclude gli altri archivi anche se cambiano dopo l’anteprima', async t => {
  const a = device(t), b = device(t)
  await (await a.diary()).api.create({text:'da escludere'})
  await (await a.reader()).api.save(book,point)
  const week = monday(), sheet = {...blank(),notes:'scheda'}
  await (await a.journal()).api.save(week,sheet)
  const plan = await b.backup.preview(await a.backup.exportJSON())
  const diary = await b.diary()
  const local = await diary.api.create({text:'locale'})
  for (const ids of [[],['epub','assente'],['epub','epub']])
    await assert.rejects(plan.confirm(ids),/Seleziona/)
  const reader = await b.reader()
  assert.equal(await reader.api.resume(book.id),undefined)
  await plan.confirm(['epub','yz.fitness'])
  assert.deepEqual(await diary.api.list(),[local])
  assert.deepEqual(await reader.api.resume(book.id),point)
  assert.deepEqual(await (await b.journal()).api.read(week),sheet)
})

test('Unisci aggiorna Ricordi senza copie e lascia intatto Tracker escluso', async t => {
  t.mock.timers.enable({apis:['Date'],now:1000})
  const a = device(t), b = device(t)
  const diary = await a.diary()
  const row = await diary.api.create({text:'iniziale'})
  await (await b.backup.preview(await diary.backup.exportJSON(),'merge')).confirm(['yz.ricordi'])
  t.mock.timers.tick(1000)
  const latest = await diary.api.replace(row.id,{text:'aggiornato',date:new Date()})
  const album = await a.album()
  await album.api.mark((await album.api.read()).data.flowers[0].name,true)
  const json = await a.backup.exportJSON()
  const copy = await b.backup.preview(json,'import')
  assert.equal(copy.summaries[0].conflicts,1)
  const merge = await b.backup.preview(json,'merge')
  assert.equal(merge.summaries[0].updated,1)
  await merge.confirm(['yz.ricordi'])
  assert.deepEqual(await (await b.diary()).api.list(),[latest])
  assert.equal((await (await b.album()).api.read()).owned.size,0)
})
