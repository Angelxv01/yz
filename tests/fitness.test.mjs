import test from 'node:test'
import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import { createCore } from '../packages/core/index.ts'
import { openStorage } from '../packages/storage/index.ts'
import fitness from '../plugins/fitness/index.ts'
import { blank, report, monday, shift, backupPolicy } from '../plugins/fitness/log.ts'

const id = '2027-01-04'
test('La settimana locale inizia lunedì anche a cavallo di Capodanno', () => {
  assert.equal(monday(new Date(2027,0,3,23)), '2026-12-28')
  assert.equal(shift(id,-7), '2026-12-28')
})
test('Il report ignora le pesate mancanti e distingue gli stati delle sedute', () => {
  const w = blank(), prev = blank()
  w.weights = [70,null,72]
  prev.weights[0] = 72
  w.workouts[0].status = 'Minima'
  w.workouts[1].status = 'Saltata'
  const result = report(id,w,prev)
  assert.match(result,/71,0 kg .*Δ -1,0 kg.*2 pesate/)
  assert.match(result,/1\/3/)
  assert.match(result,/Passi al giorno  ND/)
})
test('Una scheda per settimana, modificabile e cancellabile', async () => {
  const session = await createCore(openStorage).register(fitness)()
  try {
    const {api} = session
    const w = blank()
    await api.save(id,w)
    w.steps = 0
    await api.save(id,w)
    assert.deepEqual(await api.read(id),w)
    await assert.rejects(api.save(id,{...w,scores:[0,1,2]}))
    await api.remove(id)
    assert.deepEqual(await api.read(id),blank())
  } finally { session.close() }
})
test('Backup con giorno errato o scheda incompleta rifiutato', () => {
  const row = {id,date:id+'T00:00:00.000Z',title:'Fitness',text:JSON.stringify(blank())}
  backupPolicy.validate(row)
  assert.throws(() => backupPolicy.validate({...row,text:'{}'}))
  assert.throws(() => backupPolicy.validate({...row,id:shift(id,1)}))
})

const today = monday()
const last = shift(today,-7)
const next = shift(today,7)
const swim = {id:'swim',day:5,name:'Nuoto'}
const yoga = {id:'yoga',day:6,name:'Yoga'}

async function journal(t) {
  const storage = await openStorage(crypto.randomUUID())
  const session = await createCore(async () => storage).register(fitness)()
  t.after(() => session.close())
  return {...session, storage}
}

test('Lo storico conserva le sessioni originali e i vecchi backup si leggono senza riscriverli', async t => {
  const {storage,backup} = await journal(t)
  const legacy = {...blank(),workouts:['Minima','Saltata','Completa'],notes:'Conservare'}
  const row = {id:last,date:last+'T00:00:00.000Z',title:'Fitness',text:JSON.stringify(legacy)}
  await storage.put(row)
  const copy = await journal(t)
  await copy.api.schedule(today,[swim])
  const plan = await copy.backup.preview(await backup.exportJSON(),'merge')
  await plan.confirm()
  const week = await copy.api.read(last)
  assert.equal(week.notes,legacy.notes)
  assert.match(report(last,week,blank()),/Mar · Forza A  ·  Minima\nGio · Forza B  ·  Saltata\nVen · Cardio  ·  Completa/)
  await copy.api.schedule(today,[yoga])
  assert.deepEqual(await copy.storage.get(last),row)
  await copy.api.save(last,week)
  assert.deepEqual(await copy.api.read(last),week)
  assert.equal((await copy.api.read(today)).workouts[0].name,'Yoga')
})

test('Riordino, rinomina e cambio giorno mantengono gli stati per ID e proteggono lo storico', async t => {
  const {api,storage} = await journal(t)
  const old = blank()
  old.workouts[0].status = 'Compatta'
  await api.save(last,old)
  const before = await storage.get(last)
  await api.schedule(today,[swim,yoga])
  const week = await api.read(today)
  week.workouts[0].status = 'Completa'
  week.workouts[1].status = 'Saltata'
  week.notes = 'Nota'
  await api.save(today,week)
  await api.schedule(today,[yoga,{...swim,name:'Piscina',day:2}])
  const edited = await api.read(today)
  assert.deepEqual(edited.workouts.map(w => w.status),['Saltata','Completa'])
  assert.match(report(today,edited,old),/1\/2\nDom · Yoga  ·  Saltata\nMer · Piscina  ·  Completa/)
  await api.schedule(today,[yoga])
  assert.deepEqual(await api.read(today),edited)
  assert.deepEqual(await api.read(next),blank([yoga]))
  assert.deepEqual(await storage.get(last),before)
  await assert.rejects(api.schedule(last,[]))
})

test('Programmi successivi, settimana libera e personalizzazione singola restano indipendenti', async t => {
  const {api} = await journal(t)
  const later = shift(next,7)
  await api.save(next,{...blank(),steps:0,waist:null})
  await api.schedule(later,[])
  await api.schedule(next,[swim])
  assert.deepEqual(await api.read(today),blank())
  assert.deepEqual(await api.read(next),{...blank([swim]),steps:0,waist:null})
  assert.deepEqual(await api.read(later),blank([]))
  assert.match(report(later,await api.read(later),blank()),/Nessuna seduta prevista/)
  const special = {...blank([yoga]),custom:true}
  await api.save(next,special)
  await api.schedule(next,[swim,yoga])
  assert.deepEqual(await api.read(next),special)
  await api.remove(next)
  assert.deepEqual(await api.read(next),blank([swim,yoga]))
  assert.deepEqual(await api.read(shift(later,7)),blank([]))
})

test('Il backup unisce per data schede e programmi distinti, inclusi quelli futuri', async t => {
  const source = await journal(t), dest = await journal(t)
  await source.api.schedule(today,[swim])
  await source.api.schedule(next,[yoga])
  const w = await source.api.read(today)
  w.workouts[0].status = 'Completa'
  w.waist = null
  w.steps = null
  await source.api.save(today,w)
  const json = await source.backup.exportJSON()
  const plan = await dest.backup.preview(json,'merge')
  assert.equal(plan.added,3)
  assert.deepEqual(await dest.api.read(today),blank())
  await plan.confirm()
  assert.deepEqual(await dest.api.read(today),w)
  assert.deepEqual(await dest.api.read(next),blank([yoga]))
  const repeated = await dest.backup.preview(json,'merge')
  assert.equal(repeated.skipped,3)
  assert.equal(repeated.conflicts,0)
})

test('Programmi e schede non validi sono rifiutati prima della scrittura', async t => {
  const {api,storage} = await journal(t)
  const row = {id:today,date:today+'T00:00:00.000Z',title:'Fitness'}
  for (const bad of [[swim,swim],[{...swim,name:'  '}],[{...swim,day:7}],[{...swim,id:''}]]) {
    await assert.rejects(api.schedule(today,bad))
    assert.throws(() => backupPolicy.validate({...row,id:'plan:'+today,text:JSON.stringify(bad)}))
  }
  for (const workouts of [['Completa'],[{...swim,status:'???'}],['Completa','Saltata',null]]) {
    assert.throws(() => backupPolicy.validate({...row,text:JSON.stringify({...blank(),workouts})}))
  }
  await assert.rejects(api.schedule(shift(today,1),[yoga]))
  assert.deepEqual(await storage.snapshot(),[])
})

test('L’unione confronta separatamente programma e scheda con lo stesso lunedì', async t => {
  const local = await journal(t), remote = await journal(t)
  for (const [j,session] of [[local,swim],[remote,yoga]]) {
    await j.api.schedule(today,[session])
    await j.api.save(today,{...blank([session]),notes:session.name})
  }
  const older = '2025-01-01T00:00:00.000Z', newer = '2025-01-02T00:00:00.000Z'
  for (const j of [local,remote]) {
    const rows = await j.storage.snapshot()
    for (const row of rows) {
      const wins = row.id === today ? j === local : j === remote
      await j.storage.put({...row,updatedAt:wins ? newer : older})
    }
  }
  const merge = await local.backup.preview(await remote.backup.exportJSON(),'merge')
  assert.equal(merge.updated,1)
  await merge.confirm()
  assert.deepEqual(await local.api.read(today),{...blank([swim]),notes:'Nuoto'})
  assert.deepEqual(await local.api.read(next),blank([yoga]))
})
