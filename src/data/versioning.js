import { nowText } from '../utils/datetime.js'

/**
 * 资料多版本与留痕
 *
 * 需求：材料评审、立项资料中的资料应允许多次上传并且留痕；
 *      同一资料多次上传后版本号需要变化，并且可以查看历史版本的文件。
 *
 * 数据形态：条目上挂 `versions` 数组（从旧到新），最新一条即当前版本。
 *   { key, category, name, required, version, fileName, uploader, updatedAt, status,
 *     versions: [{ version, fileName, size, uploader, uploadedAt, note }] }
 */

/** V1.0 → V2.0；无法识别时从 V1.0 起 */
export function nextVersion(v) {
  const m = /^V?(\d+)\.(\d+)$/.exec(String(v || '').trim())
  if (!m) return 'V1.0'
  return `V${Number(m[1]) + 1}.0`
}

/** 取版本列表（保证是数组） */
export function versionsOf(item) {
  return Array.isArray(item?.versions) ? item.versions : []
}

/** 当前版本号（无版本时返回空） */
export function currentVersionOf(item) {
  const vs = versionsOf(item)
  return vs.length ? vs[vs.length - 1].version : (item?.version || '')
}

/**
 * 追加一个版本，并把条目的当前字段同步为最新版本
 * @param item 资料/材料条目（会被就地修改）
 * @param file { fileName, size, uploader, uploadedAt, note }
 * @returns 新版本号
 */
export function pushVersion(item, file) {
  if (!item) return ''
  if (!Array.isArray(item.versions)) item.versions = []
  const version = nextVersion(currentVersionOf(item))
  const entry = {
    version,
    fileName: file.fileName || '',
    size: file.size || '',
    uploader: file.uploader || '',
    uploadedAt: file.uploadedAt || nowText(),
    note: file.note || ''
  }
  // 🔴 新上传版本会取代回滚状态 ⇒ 清掉旧的「已回滚至此」标记（否则残留 ✗）
  item.versions.forEach(v => { v.rollbackTo = false })
  item.versions.push(entry)
  // 同步当前版本字段
  item.version = version
  item.fileName = entry.fileName
  item.size = entry.size
  item.uploader = entry.uploader
  item.updatedAt = entry.uploadedAt
  item.status = '已上传'
  return version
}

/** 是否为「同一资料」（按条目 key；材料按类型名） */
export function sameDocument(a, b) {
  if (!a || !b) return false
  if (a.key && b.key) return a.key === b.key
  return a.name === b.name
}

/**
 * 版本回滚（jack 2026-10-21）
 * 把条目当前字段恢复为所选历史版本（含 fileName/size/uploader/updatedAt/status），
 * 并标记该版本 rollbackTo。回滚前的版本仍在数组中留痕（数组末条即被回滚掉的版本），审计不丢 ✓
 * 🔴 不重新编号、不删历史：真实系统回滚=加一条" revert"记录，这里用"恢复字段 + 标回滚目标"表达 ✓
 */
export function rollbackVersion(item, target) {
  if (!item || !target) return
  item.version = target.version
  item.fileName = target.fileName
  item.size = target.size
  item.uploader = target.uploader
  item.updatedAt = target.uploadedAt
  if (target.status) item.status = target.status
  // 🔴 只保留本次回滚目标：清掉之前的「已回滚至此」（连续回滚否则会挂多个 ✗）
  item.versions.forEach(v => { v.rollbackTo = false })
  target.rollbackTo = true
}

/** 版本号数值（用于对比时排序：旧→新） */
export function versionNumber(v) {
  const m = /^V?(\d+)\.(\d+)/.exec(String(v || '').trim())
  return m ? Number(m[1]) + Number(m[2]) / 10 : 0
}

/**
 * 两份版本的元信息 diff（复用 VersionDiffDialog 的 fields 模式）
 * 版本对象字段：version / fileName / size / uploader / uploadedAt / note
 */
export function diffVersions(a, b) {
  const keys = [
    ['version', '版本'],
    ['fileName', '文件名'],
    ['size', '大小'],
    ['uploader', '上传人'],
    ['uploadedAt', '上传时间'],
    ['note', '说明']
  ]
  return keys.map(([k, label]) => {
    const x = a?.[k] ?? '—'
    const y = b?.[k] ?? '—'
    return { key: k, label, old: String(x), next: String(y), dirty: String(x) !== String(y) }
  })
}
