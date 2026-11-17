import assert from 'node:assert/strict'
import { interviewEvidence, resolveInterviewEvidence } from '../../src/data/interviewProjectEvidence.js'
import { financeSessionContracts } from '../../src/data/financeSessionStore.js'
import { projectRows } from '../../src/data/projectManagement.js'
import { roleChangeDestination } from '../../src/utils/roleTransition.js'
const no = 'CTMS-2026-001', asOf = '2026-11-17', contracts = JSON.parse(JSON.stringify(financeSessionContracts.value)), projects = JSON.parse(JSON.stringify(projectRows))
const run = (source=structuredClone(interviewEvidence), cs=contracts, ps=projects, date=asOf) => resolveInterviewEvidence(no, ps, cs, source, date)
const valid = run(); assert.equal(valid.ready,true); assert.equal(valid.contract.contractNo,'HT-KX301-2026-01'); assert.equal(valid.snapshot.date,'2026-06-18')
assert.equal(run(structuredClone(interviewEvidence),contracts,projects,'2026-06-13').snapshot, null)
for (const mutation of [s => s.ethics[0].projectNo = 'CTMS-2026-003', s => s.ethics[0].validTo = '2026-01-01', s => s.ethics[0].status = '待审批', s => s.ethics.push({...s.ethics[0]}), s => s.institutions[0].projectNo = 'CTMS-2026-003', s => s.applications.push({...s.applications[0]})]) { const s=structuredClone(interviewEvidence);mutation(s);const result=run(s);assert.equal(result.ready,false);assert.equal(result.snapshot,null);if(s.ethics[0].projectNo !== no)assert.equal(result.ethics,null);if(s.institutions[0].projectNo !== no)assert.equal(result.institution,null) }
for (const change of [cs => cs.find(c => c.contractNo === 'HT-KX301-2026-01').projectNo='CTMS-2026-003', cs => cs.find(c => c.contractNo === 'HT-KX301-2026-01').status='待机构审批', cs => cs.push({...cs.find(c => c.contractNo === 'HT-KX301-2026-01')})]) {const cs=structuredClone(contracts);change(cs);const result=run(structuredClone(interviewEvidence),cs);assert.equal(result.ready,false);assert.equal(result.contract,null)}
const missingEthics = structuredClone(interviewEvidence); missingEthics.ethics = []; assert.equal(run(missingEthics).ready, false)
const wrongVersion = structuredClone(interviewEvidence); wrongVersion.ethics[0].protocolVersion = 'V9.0'; assert.equal(run(wrongVersion).ethics, null)
const repeatedApproval = structuredClone(interviewEvidence); repeatedApproval.ethics.push({...repeatedApproval.ethics[0], id:'OTHER'}); assert.equal(run(repeatedApproval).ethics, null)
const duplicateId = structuredClone(contracts); duplicateId.push({...duplicateId[0], contractNo:'OTHER'}); assert.equal(run(structuredClone(interviewEvidence),duplicateId).contract, null)
const expiredContract = structuredClone(contracts); expiredContract[0].endDate = '2026-01-01'; assert.equal(run(structuredClone(interviewEvidence),expiredContract).contract, null)
assert.equal(run(undefined,contracts,[...projects,{...projects[0]}]).ready,false)
assert.equal(resolveInterviewEvidence('CTMS-2026-003',projects,contracts,interviewEvidence,asOf).ready,false)
assert.equal(run(null).ready, false)
assert.notEqual(roleChangeDestination({path:'/workspace/1/finance',query:{view:'contract'}},'CRC'),null)
assert.equal(roleChangeDestination({path:'/workspace/1/startup',query:{view:'ethics-review'}},'CRC'),null)
assert.notEqual(roleChangeDestination({path:'/workspace/1/startup',query:{view:'ethics-review'}},'财务人员'),null)
assert.equal(roleChangeDestination({path:'/workspace/1/finance',query:{view:'contract'}},'财务人员'),null)
console.log('Interview evidence blocks missing, duplicate, cross-project, expired and unapproved sources')
