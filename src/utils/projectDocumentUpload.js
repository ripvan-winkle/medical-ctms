import { pushVersion } from '../data/versioning.js'

export function applyProjectDocumentUploads(rows, files) {
  if (!Array.isArray(files) || !files.length) return false
  const targets = []
  for (const file of files) {
    const matches = rows.filter(row => row.key === file.itemKey)
    if (!file.name || !file.itemKey || matches.length !== 1) return false
    targets.push({ row: matches[0], file })
  }
  for (const { row, file } of targets) pushVersion(row, { fileName: file.name, size: file.size || '', uploader: '机构办', note: '模拟登记文件元数据' })
  return true
}
