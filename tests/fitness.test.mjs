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
  w.workouts = ['Minima','Saltata','Da registrare']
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
