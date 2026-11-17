import assert from 'node:assert/strict'
import { protocolDesignEditError } from '../../src/utils/protocolDesignScope.js'
import { startupProtocolDocuments, startupProtocolChanges } from '../../src/data/startupProtocolDocuments.js'
const current = { arms: [{ name: '组 A' }] }
const base = { allowed: true, openedProject: 'A', currentProject: 'A', originalSnapshot: JSON.stringify(current), currentDesign: current, draft: current }
assert.equal(protocolDesignEditError(base), '')
assert.match(protocolDesignEditError({ ...base, currentProject: 'B' }), /项目/)
assert.match(protocolDesignEditError({ ...base, allowed: false }), /项目/)
assert.match(protocolDesignEditError({ ...base, currentDesign: { arms: [] } }), /设计已变化/)
assert.match(protocolDesignEditError({ ...base, draft: { arms: [{ name: ' ' }] } }), /组名/)
assert(startupProtocolDocuments.value.every(row => !row.projectNo), 'legacy sample documents remain unattributed')
startupProtocolChanges.set('A', { note: 'A' })
assert.equal(startupProtocolChanges.get('B'), undefined)
console.log('Protocol design edits reject stale project or design and preserve scoped change state')
