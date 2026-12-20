import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createCore } from '../packages/core/index.ts'
import { openStorage } from '../packages/storage/index.ts'
import tracker from '../plugins/tracker/index.ts'

test('Tracker conserva le spunte dopo riapertura, aggiornamento e ripristino',async t=>{
  const open=createCore(openStorage).register(tracker)
  let session=await open()
  const {data}=await session.api.read()
  assert.equal(data.flowers.length,87)
  assert.equal(data.crossbreed.length,48)
  const name=data.flowers[0].name
  await session.api.mark(name,true)
  session.close()
  session=await open()
  assert.ok((await session.api.read()).owned.has(name))
  const next=structuredClone(data)
  next.flowers.reverse()
  t.mock.method(globalThis,'fetch',async()=>Response.json({sha:'new',content:Buffer.from(JSON.stringify(next)).toString('base64')}))
  assert.equal(await session.api.update(),true)
  assert.equal(await session.api.update(),false)
  next.flowers.pop()
  globalThis.fetch.mock.mockImplementation(async()=>Response.json({sha:'broken',content:Buffer.from(JSON.stringify(next)).toString('base64')}))
  await assert.rejects(session.api.update())
  assert.equal((await session.api.read()).data.flowers.at(-1).name,name)
  const backup=await session.backup.exportJSON()
  const other=await createCore(()=>openStorage(crypto.randomUUID())).register(tracker)()
  await (await other.backup.preview(backup)).confirm()
  assert.ok((await other.api.read()).owned.has(name))
  await other.api.mark(name,false)
  assert.equal((await other.api.read()).owned.size,0)
  session.close()
  other.close()
})
