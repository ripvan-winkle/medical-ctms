import assert from 'node:assert/strict'
import { drugLogRemark, drugDispenseRemark, drugRecoveryRemark } from '../../src/utils/drugLogDisplay.js'
assert.equal(drugLogRemark({ remark: 'S001 / C1D1 · 编码 A、B', codes: ['A', 'B'] }), 'S001 / C1D1')
assert.equal(drugLogRemark({ remark: '人工说明含编码 A', codes: ['A'] }), '人工说明含编码 A')
assert.equal(drugLogRemark({ remark: '原始备注 · 编码 A', codes: [] }), '原始备注 · 编码 A')
const remark = drugDispenseRemark({ screenNo: 'S001', visit: 'C1D1', prescriptionNo: 'RX-1', remark: '模拟备注' }, ['A'])
assert.equal(remark, 'S001 / C1D1 / RX-1 / 备注：模拟备注 · 编码 A')
assert.equal(drugLogRemark({ remark, codes: ['A'] }), 'S001 / C1D1 / RX-1 / 备注：模拟备注')
const recovery = drugRecoveryRemark({ screenNo: 'S001', drugQty: 1, emptyQty: 2, remark: '模拟回收' }, ['A'])
assert.equal(recovery, 'S001 / 剩余药品 1 + 空包装 2 / 备注：模拟回收 · 编码 A')
assert.equal(drugLogRemark({ remark: recovery, codes: ['A'] }), 'S001 / 剩余药品 1 + 空包装 2 / 备注：模拟回收')
assert.equal(drugRecoveryRemark({ screenNo: 'S001', exempt: true, remark: '按方案' }), 'S001 / 按方案免回收 / 备注：按方案')
console.log('Drug log display avoids repeating a structured code suffix')
