import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createCore} from '../packages/core/index.ts'
import {openStorage} from '../packages/storage/index.ts'
import ricordi from '../plugins/ricordi/index.ts'

const session = () => createCore(() => openStorage(crypto.randomUUID())).register(ricordi)()

test('ripristino integrale, anteprima, conflitto e seconda importazione', async () => {
  const {api,backup,close} = await session()
  const rows = await Promise.all(Array.from({length:55},(_,i) =>
    api.create({text:'Città 🌻 '+i,date:new Date(i)})))
  const json = await backup.exportJSON()
  for (const row of rows) await api.remove(row.id)
  const plan = await backup.preview(json)
  assert.equal(plan.added,55)
  assert.deepEqual(await api.list(),[])
  await plan.confirm()
  assert.deepEqual(await api.list('',60),rows.reverse())
  await api.replace(rows[0].id,{text:'nuovo',date:new Date(0)})
  const merged = await backup.preview(json)
  assert.equal(merged.conflicts,1)
  assert.equal(merged.skipped,54)
  await merged.confirm()
  assert.equal((await api.list('',60)).length,56)
  assert.equal((await api.list('nuovo')).length,1)
  assert.equal((await backup.preview(json)).added,0)
  close()
})

test('file alterato e anteprima superata non modificano i dati', async () => {
  const {api,backup,close} = await session()
  const entry = await api.create({text:'test'})
  const json = await backup.exportJSON()
  await api.remove(entry.id)
  for (const bad of ['{',json.replace('test','altro'),json.replace('yz.ricordi','xyz')])
    await assert.rejects(backup.preview(bad),/Backup non valido/)
  const plan = await backup.preview(json)
  const other = await api.create({text:'altro'})
  await assert.rejects(plan.confirm(),/Archivio modificato/)
  assert.deepEqual(await api.list(),[other])
  close()
})

test('errore di scrittura annulla tutta la transazione',async () => {
  const db = await openStorage(crypto.randomUUID())
  const row = {id:'x',date:new Date().toISOString(),title:'',text:'test'}
  await assert.rejects(db.appendIfUnchanged([], [row,row]))
  assert.deepEqual(await db.snapshot(),[])
  db.close()
})
