import assert from 'node:assert/strict'
import { packagingSpecs, createSpecDraft, commitSpecDraft, addRootLayer, saveSpec } from '../../src/data/drugPackaging.js'

const source = packagingSpecs.find(row => !row.inStock && row.status !== '待审核')
assert.ok(source)
const original = JSON.stringify(source)
const draft = JSON.parse(original)
addRootLayer(draft)
assert.equal(JSON.stringify(source), original, 'editing must not mutate shared source')
assert.ok(saveSpec(draft))
const duplicate = JSON.parse(original)
packagingSpecs.push(duplicate)
assert.equal(commitSpecDraft(draft, source.id, original), null, 'ambiguous identifiers cannot update either record')
assert.equal(JSON.stringify(source), original)
assert.equal(JSON.stringify(duplicate), original)
packagingSpecs.pop()
source.opinion = 'concurrent change'
assert.equal(commitSpecDraft(draft, source.id, original), null, 'stale edits must not overwrite shared changes')
source.opinion = JSON.parse(original).opinion
assert.equal(commitSpecDraft(draft, source.id, original), source)
assert.equal(source.layers.length, draft.layers.length)
draft.layers[0].qty = 42
assert.notEqual(source.layers[0].qty, 42, 'committed layers must not alias the draft')
const count = packagingSpecs.length
const fresh = createSpecDraft(source.drugId)
assert.ok(fresh)
assert.equal(packagingSpecs.length, count, 'opening a new draft must not add a record')
assert.equal(commitSpecDraft(fresh, '', ''), null, 'empty drafts cannot be committed')
addRootLayer(fresh)
assert.ok(saveSpec(fresh))
const created = commitSpecDraft(fresh, '', '')
assert.ok(created)
assert.equal(packagingSpecs.length, count + 1)
assert.equal(packagingSpecs.filter(row => row.id === created.id).length, 1)
const locked = packagingSpecs.find(row => row.inStock)
assert.equal(commitSpecDraft(JSON.parse(JSON.stringify(locked)), locked.id, JSON.stringify(locked)), null)
assert.equal(createSpecDraft('missing'), null)
console.log('Shared packaging drafts isolate changes and reject stale or locked records')
