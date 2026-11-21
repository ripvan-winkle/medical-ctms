import { createPasswordHash } from '../../server/publicAccounts.js'

let password = ''
for await (const chunk of process.stdin.setEncoding('utf8')) {
  password += chunk
  if (password.length > 258) break
}
try {
  const hash = await createPasswordHash(password.replace(/\r?\n$/, ''))
  process.stdout.write(`${hash}\n`)
} catch {
  console.error('Supply a nonempty password of at most 256 UTF-8 bytes on stdin.')
  process.exitCode = 1
}
