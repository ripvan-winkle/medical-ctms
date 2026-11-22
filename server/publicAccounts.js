import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { readFile } from 'node:fs/promises'
import { userRows } from '../src/data/platformManagement.js'

const derive = promisify(scrypt)
const cost = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
const accountPattern = /^[a-zA-Z0-9_.-]{1,64}$/
const hashPattern = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{64})$/
const knownAccounts = new Set(userRows.filter(row => row.status === '启用').map(row => row.account))
const unknownSalt = randomBytes(16)
const unknownHash = randomBytes(32)

export function validPassword(password) {
  return typeof password === 'string' && password.length > 0 && Buffer.byteLength(password, 'utf8') <= 256
}

export async function createPasswordHash(password) {
  if (!validPassword(password)) throw new Error('invalid_password')
  const salt = randomBytes(16)
  const hash = await derive(password, salt, 32, cost)
  return `scrypt-v1:${salt.toString('hex')}:${hash.toString('hex')}`
}

export async function loadPublicAccounts(file) {
  if (!file) throw new Error('accounts_config')
  let entries
  try { entries = JSON.parse(await readFile(file, 'utf8')) } catch { throw new Error('accounts_config') }
  if (!Array.isArray(entries) || !entries.length) throw new Error('accounts_config')
  const accounts = new Map()
  for (const entry of entries) {
    const match = typeof entry?.passwordHash === 'string' && hashPattern.exec(entry.passwordHash)
    if (typeof entry?.username !== 'string' || !accountPattern.test(entry.username) || accounts.has(entry.username) ||
        !knownAccounts.has(entry.demoAccount) || typeof entry.canScreen !== 'boolean' || !match) throw new Error('accounts_config')
    accounts.set(entry.username, {
      demoAccount: entry.demoAccount, canScreen: entry.canScreen,
      salt: Buffer.from(match[1], 'hex'), hash: Buffer.from(match[2], 'hex')
    })
  }
  return accounts
}

export async function authenticatePublicAccount(accounts, username, password) {
  if (typeof username !== 'string' || !accountPattern.test(username) || !validPassword(password)) return null
  const entry = accounts.get(username)
  const candidate = await derive(password, entry?.salt ?? unknownSalt, 32, cost)
  return timingSafeEqual(candidate, entry?.hash ?? unknownHash) && entry
    ? { account: entry.demoAccount, canScreen: entry.canScreen,
      taskScope: 'ctms-public-prescreen-v2:' + createHash('sha256').update(username).digest('hex') } : null
}
