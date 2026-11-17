import { ElMessage } from 'element-plus'
import { compareVersionLines } from './versionTextDiff.js'
import { csvText } from './csvExport.js'

/**
 * 导出「版本对比」结果为 CSV（全站共用）
 *
 * 行格式：字段 / 旧值 / 新值 / 是否变化
 * 若传了 `content`（文件正文 { old, next }），在末尾追加「文件内容（逐行）」对照段。
 *
 * @param {object} opt
 * @param {string} opt.title      对比标题（用于文件名）
 * @param {Array}  opt.rows       [{ label, old, next, dirty }]
 * @param {object} [opt.content]  { old, next } 正文（可选）
 * @param {string} [opt.prefix]   文件名前缀，默认「版本对比」
 * @returns {string|null} 生成的 CSV 文本；无内容时返回 null
 */
export function exportVersionDiffCsv({ title = '', rows = [], content = null, prefix = '版本对比' } = {}) {
  const head = ['字段', '旧值', '新值', '是否变化']
  const lines = (rows || []).map(r => [r.label, r.old, r.next, r.dirty ? '是' : '否'])

  const hasContent = !!content
  const contentAvailable = hasContent && typeof content.old === 'string' && content.old.length > 0 && typeof content.next === 'string' && content.next.length > 0
  if (!lines.length && !hasContent) {
    ElMessage.warning('没有可导出的对比结果')
    return null
  }
  if (hasContent && !contentAvailable) {
    lines.push([])
    lines.push(['文件内容（逐行）', content.old ? '有正文快照' : '缺少正文快照', content.next ? '有正文快照' : '缺少正文快照', '无法比较'])
  }
  if (contentAvailable) {
    const { left, right } = compareVersionLines(content.old, content.next)
    lines.push([])
    lines.push(['文件内容（逐行）', '旧版正文', '新版正文', '是否变化'])
    for (let i = 0; i < left.length; i++) {
      lines.push([String(i + 1), left[i].text ?? '', right[i].text ?? '', left[i].dirty ? '是' : '否'])
    }
  }

  const csv = csvText(head, lines)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${prefix}_${title || 'diff'}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
  ElMessage.success('对比结果已导出')
  return csv
}
