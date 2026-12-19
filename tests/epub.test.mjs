import test from 'node:test'
import assert from 'node:assert/strict'
import { createCore } from '../packages/core/index.ts'
import epub from '../plugins/epub/index.ts'

test('EPUB si apre senza accedere allo storage', async () => {
  const core = createCore(() => assert.fail('storage non richiesto'))
  const open = core.registerStateless(epub)
  assert.deepEqual(core.list(), [epub.manifest])
  assert.throws(() => core.registerStateless(epub), /già registrato/)
  assert.equal(typeof (await open()).readBook, 'function')
})
