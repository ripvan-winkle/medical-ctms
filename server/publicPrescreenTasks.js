import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, open, realpath, rename, unlink, writeFile } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { readPrescreenTask, writePrescreenTask } from '../src/utils/hospitalRecruitmentSavedTask.js'

const recordLimit = 65536

export async function publicTaskStore(directory, dist) {
  if (!directory) return null
  try {
    if (!isAbsolute(directory)) throw Error()
    const root = await realpath(directory)
    const staticRoot = await realpath(dist)
    const fromDist = relative(staticRoot, root)
    const fromRoot = relative(root, staticRoot)
    const external = path => path === '..' || path.startsWith('..' + sep)
    const stat = await lstat(directory)
    if (!stat.isDirectory() || root !== resolve(directory) || stat.uid !== process.getuid() ||
        (stat.mode & 0o077) || !external(fromDist) || !external(fromRoot)) throw Error()
    const pathFor = key => {
      if (!/^ctms-public-prescreen-v2:[a-f0-9]{64}$/.test(key)) throw Error()
      return join(root, key.slice('ctms-public-prescreen-v2:'.length) + '.json')
    }
    return {
      async read(key) {
        let handle
        try {
          handle = await open(pathFor(key), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
          const stat = await handle.stat()
          if (!stat.isFile() || stat.uid !== process.getuid() || (stat.mode & 0o077) ||
              stat.size > recordLimit) return { status: 'invalid' }
          const data = Buffer.alloc(recordLimit + 1)
          const { bytesRead } = await handle.read(data, 0, data.length, 0)
          if (bytesRead > recordLimit) return { status: 'invalid' }
          return readPrescreenTask({ getItem: () => data.subarray(0, bytesRead).toString('utf8') }, key)
        } catch (error) {
          return { status: error.code === 'ENOENT' ? 'empty' : 'unavailable' }
        } finally { await handle?.close() }
      },
      async save(key, value) {
        let contents
        const status = writePrescreenTask({ setItem: (_key, data) => { contents = data } }, key, value)
        if (status !== 'ready') return status
        const target = pathFor(key), temporary = join(root, randomUUID() + '.tmp')
        try {
          await writeFile(temporary, contents, { mode: 0o600, flag: 'wx' })
          await rename(temporary, target)
          return 'ready'
        } catch {
          await unlink(temporary).catch(() => {})
          return 'unavailable'
        }
      }
    }
  } catch { throw Error('task_storage_config') }
}
