<script setup>
import { computed, ref } from 'vue'
import { Download, Switch } from '@element-plus/icons-vue'
import { diffDesigns } from '../../data/designVersions.js'
import { compareVersionLines } from '../../utils/versionTextDiff.js'
import TableScrollRegion from './TableScrollRegion.vue'

/**
 * 历史版本对比（jack 2026-10-21 新增）
 *
 * 两种形态：
 *   ① `mode="design"`  —— 分组与随机化设计：按字段逐项 diff（摊平 rows ✓）
 *   ② `mode="fields"`  —— 方案文档等按 key 摊平的结构化内容
 *   ③ `mode="text"`    —— 纯文本内容（左右两栏全文对照）
 *   ④ `content` 入参   —— 文档模式（fields）下，在字段表下方**追加文件正文对照**
 *                       （用 mode="text" 同一套逐行高亮，左旧右新，改动的行标红 ✓）
 *
 * 🔴 不显示「文件的字节差」✗ —— 原型没有真实文件内容 ✓
 *    文档对比展示**版本元信息 + 变更说明 + 正文逐行对照**，并在说明里讲清楚 ✓
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '版本对比' },
  /** design | fields | text */
  mode: { type: String, default: 'design' },
  /** design 模式：两份设计快照 */
  oldDesign: { type: Object, default: null },
  newDesign: { type: Object, default: null },
  /** fields 模式：[{ label, old, next }]；text 模式：{ old, next } */
  rows: { type: Array, default: () => [] },
  /** 文件正文对照：{ old, next }（fields 模式下追加在字段表下方） */
  content: { type: Object, default: null },
  text: { type: Object, default: () => ({ old: '', next: '' }) },
  oldLabel: { type: String, default: '' },
  newLabel: { type: String, default: '' },
  /**
   * 可选：版本列表 [{ id, label }]
   * 传了就显示「版本 A / 版本 B」两个下拉，可**任选两版**对比；
   * 不传则沿用「旧 / 新」两侧标签（设计版本那种固定的相邻对比）。
   * 切换时通过 `change` 事件把 { aId, bId } 抛给调用方重算 ✓
   */
  versions: { type: Array, default: () => [] },
  aId: { type: String, default: '' },
  bId: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'export', 'change'])

const dialogVisible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

/** design 模式的 diff 行 */
const designRows = computed(() => (props.mode === 'design' ? diffDesigns(props.oldDesign, props.newDesign) : []))
const changedCount = computed(() => {
  const list = props.mode === 'design' ? designRows.value : props.rows
  return list.filter(r => r.dirty).length
})
const totalCount = computed(() => {
  const list = props.mode === 'design' ? designRows.value : props.rows
  return list.length
})

/**
 * 文本模式的并排 diff：按行比对，同序号不同的行标红
 * （原型不做 LCS 字符级 diff ✗ —— 那要引入 diff 库或写一坨算法，
 *  对"看改了哪几段"这个目标，行级高亮已经够用 ✓）
 *  🔴 正文优先用 `content` 入参（fields 模式下的文件内容对照），否则用 `text` ✓
 */
const textSource = computed(() =>
  props.content ?? props.text
)
const showTextBlock = computed(() => props.mode === 'text' || !!props.content)
const textAvailable = computed(() => typeof textSource.value?.old === 'string' && textSource.value.old.length > 0 && typeof textSource.value?.next === 'string' && textSource.value.next.length > 0)
/**
 * 🔴 「仅显示差异行」开关：正文长（真实方案几百行）时，只留变化行才看得清 ✓
 *  过滤左/右两份到同一组 dirty 行；无差异时给占位提示 ✓
 */
const onlyDiff = ref(false)
const textLines = computed(() => compareVersionLines(textSource.value.old, textSource.value.next))
const dirtyLineCount = computed(() => textLines.value.left.filter(l => l.dirty).length)
const displayTextLines = computed(() => {
  if (!onlyDiff.value) return textLines.value
  return {
    left: textLines.value.left.filter(l => l.dirty),
    right: textLines.value.right.filter(l => l.dirty)
  }
})
function scrollTextRegion(event) {
  const region = event.currentTarget
  if (event.key === 'ArrowDown') region.scrollTop += 48
  else if (event.key === 'ArrowUp') region.scrollTop -= 48
  else if (event.key === 'Home') region.scrollTop = 0
  else if (event.key === 'End') region.scrollTop = region.scrollHeight
  else return
  event.preventDefault()
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    :title="title"
    width="980px"
    append-to-body
    destroy-on-close
    top="6vh"
    class="ver-diff-dialog"
  >
    <!-- 传了 versions ⇒ 显示「版本 A / 版本 B」下拉，可任选两版对比 -->
    <div v-if="versions.length" class="vd-pickers">
      <div class="vd-pick">
        <span class="vd-pick-label">版本 A</span>
        <el-select
          :model-value="aId"
          aria-label="对比版本 A"
          size="small"
          filterable
          style="width: 330px"
          placeholder="选择版本"
          @update:model-value="v => emit('change', { aId: v, bId })"
        >
          <el-option v-for="o in versions" :key="o.id" :label="o.label" :value="o.id" />
        </el-select>
      </div>
      <el-icon class="vd-swap"><Switch /></el-icon>
      <div class="vd-pick">
        <span class="vd-pick-label">版本 B</span>
        <el-select
          :model-value="bId"
          aria-label="对比版本 B"
          size="small"
          filterable
          style="width: 330px"
          placeholder="选择版本"
          @update:model-value="v => emit('change', { aId, bId: v })"
        >
          <el-option v-for="o in versions" :key="o.id" :label="o.label" :value="o.id" />
        </el-select>
      </div>
      <div class="vd-spacer" />
      <el-tag type="info" effect="plain" size="small">
        <template v-if="mode === 'text'">{{ textAvailable ? `正文 ${dirtyLineCount} 行不同` : '正文无法比较' }}</template>
        <template v-else>共 {{ totalCount }} 项 · <b class="vd-changed">{{ changedCount }}</b> 项有变化<span v-if="textAvailable && dirtyLineCount"> · 正文 <b class="vd-changed">{{ dirtyLineCount }}</b> 行不同</span></template>
      </el-tag>
    </div>

    <!-- 未传 versions ⇒ 沿用「旧 / 新」两侧标签（设计版本固定相邻对比） -->
    <div v-else class="vd-head">
      <div class="vd-side">
        <span class="vd-tag is-old">旧</span>
        <span class="vd-label">{{ oldLabel || '上一版本' }}</span>
      </div>
      <div class="vd-mid">
        <el-tag type="info" effect="plain" size="small">
          <template v-if="mode === 'text'">{{ textAvailable ? `正文 ${dirtyLineCount} 行不同` : '正文无法比较' }}</template>
          <template v-else>共 {{ totalCount }} 项 · <b class="vd-changed">{{ changedCount }}</b> 项有变化</template>
        </el-tag>
      </div>
      <div class="vd-side is-right">
        <span class="vd-label">{{ newLabel || '当前版本' }}</span>
        <span class="vd-tag is-new">新</span>
      </div>
    </div>

    <!-- design / fields：字段级 diff -->
    <template v-if="mode !== 'text'">
      <TableScrollRegion label="版本字段差异表">
      <el-table data-ctms-table-id="affac08c-1" :data="mode === 'design' ? designRows : rows" size="small" border max-height="460">
        <el-table-column prop="label" label="字段" width="140" fixed>
          <template #default="{ row }">
            <span :class="{ 'vd-field-dirty': row.dirty }">{{ row.label }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="versions.length ? '版本 A' : '旧值'" min-width="320">
          <template #default="{ row }">
            <span class="vd-old">{{ row.old || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="versions.length ? '版本 B' : '新值'" min-width="320">
          <template #default="{ row }">
            <span :class="{ 'vd-changed-text': row.dirty }">{{ row.next || '—' }}</span>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </template>

    <!-- text / content：左右全文对照（文件内容对比） -->
    <template v-if="showTextBlock">
      <div v-if="mode !== 'text'" class="vd-content-head">
        <el-divider content-position="left">文件内容对比（逐行）</el-divider>
      </div>
      <p class="vd-content-note">正文按相同行号逐行对照；插入或删除可能导致后续行连续标记为差异。此处不比较文件字节。</p>
      <div v-if="!textAvailable" class="vd-nodiff">至少一个版本缺少正文快照，无法比较正文。</div>
      <template v-else>
      <div class="vd-content-bar">
        <el-switch v-model="onlyDiff" size="small" aria-label="仅显示差异行" />
        <span class="vd-bar-label">仅显示差异行</span>
        <span class="vd-bar-count">变化 {{ dirtyLineCount }} 行</span>
      </div>
      <div v-if="onlyDiff && dirtyLineCount === 0" class="vd-nodiff">两份文件内容无差异</div>
      <div v-else class="vd-text-wrap">
        <div class="vd-text-col" tabindex="0" role="region" :aria-label="versions.length ? '版本 A 正文' : '旧版本正文'" @keydown.self="scrollTextRegion">
          <div class="vd-text-title">{{ versions.length ? '版本 A' : '旧版本' }}</div>
          <div v-for="l in displayTextLines.left" :key="'l' + l.no" class="vd-text-line" :class="{ 'is-empty': l.empty }">
            <span class="vd-ln">{{ l.no }}</span>
            <span class="vd-lt" :class="{ 'is-dirty': l.dirty }">{{ l.text }}</span>
          </div>
        </div>
        <div class="vd-text-col" tabindex="0" role="region" :aria-label="versions.length ? '版本 B 正文' : '新版本正文'" @keydown.self="scrollTextRegion">
          <div class="vd-text-title">{{ versions.length ? '版本 B' : '新版本' }}</div>
          <div v-for="l in displayTextLines.right" :key="'r' + l.no" class="vd-text-line" :class="{ 'is-empty': l.empty }">
            <span class="vd-ln">{{ l.no }}</span>
            <span class="vd-lt" :class="{ 'is-dirty': l.dirty }">{{ l.text }}</span>
          </div>
        </div>
      </div>
      </template>
    </template>

    <template #footer>
      <span class="vd-footer-note">对比仅本页有效；导出对比可与归档一并送审。</span>
      <el-button :icon="Download" @click="emit('export')">导出对比</el-button>
      <el-button @click="dialogVisible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.vd-head {
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px; margin-bottom: 10px;
}
.vd-pickers { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
.vd-pick { display: flex; align-items: center; gap: 8px; }
.vd-pick-label { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--el-text-color-regular); white-space: nowrap; }
.vd-swap { color: var(--el-text-color-secondary); font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.vd-spacer { flex: 1; }
.vd-side { display: flex; align-items: center; gap: 8px; }
.vd-side.is-right { flex-direction: row; }
.vd-mid { flex: 1; text-align: center; }
.vd-label { font-size: 13px; color: var(--el-text-color-regular); }
.vd-tag {
  display: inline-flex; align-items: center; justify-content: center;
  width: 22px; height: 22px; border-radius: 4px;
  font-size: 12px; color: #fff;
}
.vd-tag.is-old { background: var(--el-color-info); }
.vd-tag.is-new { background: var(--el-color-primary); }
.vd-changed { color: var(--el-color-danger); }
.vd-field-dirty { font-weight: 500; color: var(--el-color-danger); }
.vd-old { color: var(--el-text-color-secondary); }
.vd-changed-text { color: var(--el-color-danger); font-weight: 500; }
.vd-footer-note { margin-right: auto; font-size: 12px; color: var(--el-text-color-secondary); }

.vd-content-note { margin: 10px 0 0; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.5; }
.vd-content-bar { display: flex; align-items: center; gap: 10px; margin: 10px 0 8px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: var(--el-text-color-regular); }
.vd-bar-label { user-select: none; }
.vd-bar-count { color: var(--el-color-danger); }
.vd-nodiff { padding: 18px; text-align: center; color: var(--el-text-color-secondary); font-size: 13px; background: var(--el-fill-color-light); border-radius: 6px; }
.vd-text-wrap { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.vd-text-col {
  border: 1px solid var(--el-border-color-lighter); border-radius: 6px;
  padding: 8px 0; max-height: 460px; overflow: auto;
  font-size: 12px; line-height: 1.8;
}
.vd-text-col:focus-visible { outline: 2px solid var(--ctms-primary, #2f6bed); outline-offset: -2px; }
.vd-text-line { display: flex; gap: 8px; padding: 0 10px; }
.vd-text-line.is-empty { opacity: .35; }
.vd-ln {
  flex: none; width: 26px; text-align: right;
  color: var(--el-text-color-placeholder); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
}
.vd-lt { flex: 1; white-space: pre-wrap; word-break: break-all; }
.vd-lt.is-dirty { background: var(--el-color-danger-light-9); border-radius: 2px; }
.vd-text-title { padding: 0 10px 6px; color: var(--el-text-color-secondary); font-weight: 600; }
@media (max-width: 767px) {
  .vd-pick { width: 100%; min-width: 0; }
  .vd-pick :deep(.el-select) { width: auto !important; flex: 1; min-width: 0; }
  .vd-head { flex-wrap: wrap; }
  .vd-text-wrap { grid-template-columns: minmax(0, 1fr); }
  .vd-text-col { min-width: 0; max-height: 240px; }
}
</style>
