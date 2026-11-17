import assert from 'node:assert/strict'
import { blindingPackages, repackRules, createPackageDraft, commitPackageDraft, addPackageItem, copyPackage, removePackage, drugById, drugItemMatchesDictionary } from '../../src/data/drugBlinding.js'

const inconsistent = blindingPackages[1]
assert.equal(drugItemMatchesDictionary(inconsistent.items[0]), false)
assert.equal(commitPackageDraft(JSON.parse(JSON.stringify(inconsistent)), inconsistent.id, JSON.stringify(inconsistent)), null, 'mismatched drug metadata must be reviewed before saving')
const corrected = JSON.parse(JSON.stringify(inconsistent))
const selected = drugById(corrected.items[0].drugId)
corrected.items[0].drugName = selected.genericName; corrected.items[0].spec = selected.spec
assert.equal(commitPackageDraft(corrected, inconsistent.id, JSON.stringify(inconsistent)), inconsistent, 'reviewed metadata may be saved')
const source = blindingPackages[0]
const snapshot = JSON.stringify(source)
const draft = JSON.parse(snapshot)
draft.name = '修改后的包装'
draft.items[0].qty = 7
assert.equal(JSON.stringify(source), snapshot, 'draft edits must not change the shared record')
const duplicate = JSON.parse(snapshot)
blindingPackages.push(duplicate)
assert.equal(commitPackageDraft(draft, source.id, snapshot), null, 'ambiguous identifiers cannot update either record')
assert.equal(copyPackage(source.id), null, 'ambiguous identifiers cannot be copied')
assert.equal(removePackage(source.id), false, 'ambiguous identifiers cannot be deleted')
assert.equal(JSON.stringify(source), snapshot)
assert.equal(JSON.stringify(duplicate), snapshot)
blindingPackages.pop()
source.name = '其他操作修改'
assert.equal(commitPackageDraft(draft, source.id, snapshot), null, 'stale edits must not overwrite changes')
source.name = JSON.parse(snapshot).name
assert.equal(commitPackageDraft(draft, source.id, snapshot), source)
draft.items[0].qty = 8
assert.equal(source.items[0].qty, 7, 'saved items must not alias the draft')
const count = blindingPackages.length
const fresh = createPackageDraft()
assert.equal(blindingPackages.length, count, 'opening a draft must not create a record')
assert.equal(commitPackageDraft(fresh, '', ''), null)
fresh.name = '新包装'
addPackageItem(fresh, 'DD-001')
fresh.items[0].qty = null
assert.equal(commitPackageDraft(fresh, '', ''), null)
fresh.items[0].qty = 1
const created = commitPackageDraft(fresh, '', '')
assert.ok(created)
assert.equal(blindingPackages.length, count + 1)
const copied = copyPackage(created.id)
assert.ok(copied)
repackRules.push({ id: 'test-reference', blindingId: copied.id })
assert.equal(removePackage(copied.id), false, 'a package referenced by a rule cannot be deleted')
repackRules.pop()
assert.equal(removePackage(copied.id), true, 'an unused unreferenced copy may be deleted')
assert.equal(new Set(blindingPackages.map(row => row.id)).size, blindingPackages.length)
console.log('Blinding package drafts are isolated, validated, and reject stale records')
