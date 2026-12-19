import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createCore } from '../packages/core/index.ts'
import { openStorage } from '../packages/storage/index.ts'
import ricordi from '../plugins/ricordi/index.ts'

test('la registrazione non carica il plugin', async () => {
  const core = createCore(openStorage)
  let loads = 0
  const open = core.register({...ricordi, load() { loads++; return ricordi.load() }})
  assert.equal(core.list()[0].name, 'Ricordi')
  assert.throws(() => core.register(ricordi), /già registrato/)
  assert.equal(loads, 0)
  const session = await open()
  assert.equal(loads, 1)
  session.close()
})

test('salvataggio, riapertura, ordine, ricerca, modifiche e cancellazione', async () => {
  const open = createCore(openStorage).register(ricordi)
  const first = await open()
  const old = await first.api.create({text:'Roma',date:new Date(0)})
  const recent = await first.api.create({title:'Mare',text:'Napoli'})
  first.close()
  const {api,close} = await open()
  assert.deepEqual(await api.list(), [recent,old])
  assert.deepEqual(await api.list('',1,1), [old])
  assert.deepEqual(await api.list('MARE'), [recent])
  await assert.rejects(api.create({text:'  '}), /obbligatorio/)
  const edited = await api.replace(old.id,{text:'Torino',date:new Date(old.date)})
  assert.deepEqual(await api.list('torino'), [edited])
  const other = await openStorage('yz.altro')
  assert.deepEqual(await other.list('',50,0), [])
  other.close()
  await api.remove(old.id)
  await assert.rejects(api.replace(old.id,{text:'Roma',date:new Date()}), /inesistente/)
  assert.deepEqual(await api.list(), [recent])
  close()
})
