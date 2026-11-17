import { reactive } from 'vue'

// Session-only: a manual withdrawal must not be silently undone on remount.
const withdrawals = reactive(new Set())
const key = (account, projectNo, standalone, patientId) => JSON.stringify([account, standalone ? 'hospital' : 'project', standalone ? '' : projectNo, patientId])
export const isScreeningWithdrawn = (account, projectNo, standalone, patientId) => withdrawals.has(key(account, projectNo, standalone, patientId))
export const markScreeningWithdrawn = (account, projectNo, standalone, patientId) => withdrawals.add(key(account, projectNo, standalone, patientId))
export const clearScreeningWithdrawn = (account, projectNo, standalone, patientId) => withdrawals.delete(key(account, projectNo, standalone, patientId))
