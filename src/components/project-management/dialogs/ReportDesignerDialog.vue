<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, ref, watch, nextTick, onMounted, onBeforeUnmount, onActivated, onDeactivated } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Delete, Plus, Refresh, CopyDocument, Rank,
  Histogram, Sort, Menu, TrendCharts, DataLine, PieChart, Odometer, Aim, Filter, DataBoard, Grid, Tickets
} from '@element-plus/icons-vue'
import ReportChart from '../../report-designer/ReportChart.vue'
import {
  REPORT_SOURCES, REPORT_BLOCK_TYPES, compatibleSources, sourceById,
  DEFAULT_REPORT_BLOCKS, saveReportDesign
} from '../../../data/reportDesigner.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  blocks: { type: Array, default: () => [] },
  /** 统计页当前结果行（喂给「立项项目清单」明细表） */
  statRows: { type: Array, default: () => [] },
  canSave: { type: Function, default: () => false }
})
const emit = defineEmits(['update:modelValue', 'save'])
const route = useRoute()
const router = useRouter()
const savedSnapshot = ref('')
const active = ref(true)
onActivated(() => { active.value = true })
onDeactivated(() => { active.value = false })

/** 图表类型 → 图标组件（数据层只存名字，UI 映射放这里 ✓） */
const ICONS = {
  Histogram, Sort, Menu, TrendCharts, DataLine, PieChart,
  Odometer, Aim, Filter, DataBoard, Grid, Tickets
}

const draft = ref([])
const selectedId = ref('')
const previewMode = ref(false)
const addingType = ref('bar')
const dragIndex = ref(-1)
const dragOver = ref(-1)

watch(() => props.modelValue, open => {
  if (!open) return
  // 每次打开都从外部最新布局拷一份，取消时不污染原布局
  draft.value = (props.blocks || []).map(b => ({ ...b }))
  selectedId.value = draft.value.length ? draft.value[0].id : ''
  previewMode.value = false
  dragIndex.value = -1
  dragOver.value = -1
  savedSnapshot.value = JSON.stringify(draft.value)
}, { immediate: true })

const isDirty = computed(() => JSON.stringify(draft.value) !== savedSnapshot.value)
const removeGuard = router.beforeEach(async (to, from) => {
  const leaving = to.path !== from.path || to.query.view !== from.query.view || to.query.detail !== from.query.detail
  if (!active.value || !leaving || !isDirty.value) return true
  try {
    await ElMessageBox.confirm('报表布局尚未保存，离开后修改将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '离开', cancelButtonText: '继续编辑', type: 'warning' })
    return true
  } catch { return false }
})
function warnBeforeUnload(event) {
  if (!active.value || !isDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload))
onBeforeUnmount(() => { removeGuard(); window.removeEventListener('beforeunload', warnBeforeUnload) })

const selected = computed(() => draft.value.find(b => b.id === selectedId.value) || null)

const labelOf = (key) => (REPORT_BLOCK_TYPES.find(t => t.key === key) || {}).label || key
const iconOf = (key) => ICONS[(REPORT_BLOCK_TYPES.find(t => t.key === key) || {}).icon] || Histogram

/** 把统计页实时行注入「立项项目清单」数据源（其余为静态 mock） */
function sourceFor(sourceId) {
  const s = sourceById(sourceId)
  if (!s) return null
  if (sourceId === 'project-list') {
    return {
      ...s,
      rows: props.statRows.map(r => ({
        applicationId: r.applicationId, projectName: r.projectName,
        sponsor: r.sponsor, department: r.department, status: r.status
      }))
    }
  }
  return s
}

const newId = () => `blk-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`

/**
 * 添加图表块
 *
 * @param type     图表类型（默认取左栏当前选中的）
 * @param sourceId 数据源 id（不传则取该类型的第一个兼容数据源）
 *
 * 插到**当前选中块之后**（而不是永远追加到末尾 ✓）—— 编辑长报表时不用再手动上移。
 */
function addBlock(type = addingType.value, sourceId = '') {
  const src = sourceId ? sourceById(sourceId) : compatibleSources(type)[0]
  if (!src) { ElMessage.warning('该图表类型没有可用数据源'); return }
  const id = newId()
  const block = {
    id,
    type,
    title: src.name,
    sourceId: src.id,
    span: type === 'table' || type === 'heatmap' ? 2 : 1
  }
  const at = selectedId.value ? draft.value.findIndex(b => b.id === selectedId.value) : -1
  if (at >= 0) draft.value.splice(at + 1, 0, block)
  else draft.value.push(block)
  selectedId.value = id
  previewMode.value = false
}

function addWithSource(src, type) {
  addBlock(type, src.id)
}

function removeBlock(blk) {
  const i = draft.value.findIndex(b => b.id === blk.id)
  if (i < 0) return
  draft.value.splice(i, 1)
  if (selectedId.value === blk.id) {
    selectedId.value = draft.value.length ? draft.value[Math.min(i, draft.value.length - 1)].id : ''
  }
}

function duplicate(blk) {
  const i = draft.value.findIndex(b => b.id === blk.id)
  if (i < 0) return
  const copy = { ...blk, id: newId(), title: (blk.title || '').slice(0, 26) + '（副本）' }
  draft.value.splice(i + 1, 0, copy)
  selectedId.value = copy.id
}

function toggleSpan(blk) {
  blk.span = blk.span === 2 ? 1 : 2
}

async function moveBlock(blk, delta, event) {
  const from = draft.value.findIndex(b => b.id === blk.id)
  const to = from + delta
  if (from < 0 || to < 0 || to >= draft.value.length) return
  const control = event?.currentTarget
  const [moved] = draft.value.splice(from, 1)
  draft.value.splice(to, 0, moved)
  selectedId.value = blk.id
  await nextTick()
  control?.focus()
}

/* ---------- 拖拽排序 ---------- */
function onDragStart(i, e) {
  if (previewMode.value) return
  dragIndex.value = i
  e.dataTransfer.effectAllowed = 'move'
  try { e.dataTransfer.setData('text/plain', String(i)) } catch { /* ignore */ }
}
function onDragOver(i) {
  if (previewMode.value) return
  dragOver.value = i
}
function onDrop(i) {
  const from = dragIndex.value
  if (from < 0 || from === i) { dragIndex.value = -1; dragOver.value = -1; return }
  const arr = draft.value
  const [moved] = arr.splice(from, 1)
  arr.splice(i, 0, moved)
  dragIndex.value = -1
  dragOver.value = -1
}
function onDragEnd() {
  dragIndex.value = -1
  dragOver.value = -1
}

function resetDefault() {
  draft.value = DEFAULT_REPORT_BLOCKS.map(b => ({ ...b, id: newId() }))
  selectedId.value = draft.value.length ? draft.value[0].id : ''
  previewMode.value = false
}

function close() { emit('update:modelValue', false) }

function save() {
  if (!props.canSave()) { ElMessage.warning('角色、权限或已保存布局已变化，请核对后重新打开'); return }
  if (!draft.value.length) { ElMessage.warning('请至少保留一个图表块'); return }
  const bad = draft.value.filter(b => {
    const s = sourceById(b.sourceId)
    return !s || !s.kinds.includes(b.type)
  })
  if (bad.length) { ElMessage.warning(`有 ${bad.length} 个图表块的数据源与图表类型不匹配，请检查`); return }
  const ok = saveReportDesign(draft.value)
  savedSnapshot.value = JSON.stringify(draft.value)
  emit('save', draft.value.map(b => ({ ...b })))
  ElMessage.success(ok ? `已保存 ${draft.value.length} 个图表块` : '已应用（本地存储不可用，刷新后不保留）')
  close()
}

/** 选中块换类型时，数据源可能不再兼容 ⇒ 自动挑第一个可用数据源 */
function onTypeChange(blk, type) {
  blk.type = type
  const cur = sourceById(blk.sourceId)
  if (!cur || !cur.kinds.includes(type)) {
    const cand = compatibleSources(type)[0]
    if (cand) blk.sourceId = cand.id
  }
}

const sourceOptions = computed(() => selected.value ? compatibleSources(selected.value.type) : [])

/** 图表类型按「对比 / 趋势 / 占比 / 明细」分组 */
const typeGroups = computed(() => {
  const map = new Map()
  for (const t of REPORT_BLOCK_TYPES) {
    const g = t.group || '其他'
    if (!map.has(g)) map.set(g, [])
    map.get(g).push(t)
  }
  return Array.from(map.entries()).map(([name, items]) => ({ name, items }))
})

function title() { return previewMode.value ? '预览报表' : '设计报表' }
</script>

<template>
  <PageFrame kind="workspace" class="rd-page">
    <PageHeader :title="title()">
      <template #back><PageBackButton @click="close">返回统计报表</PageBackButton></template>
      <template #actions>

        <el-button @click="close">取消</el-button>
        <el-button type="primary" @click="save">保存并应用</el-button>
      </template>
    </PageHeader>
    <div class="rd-root">
      <!-- 左：图表类型 + 数据源 -->
      <aside class="rd-left">
        <div class="rd-panel-title">图表类型</div>
        <div v-for="g in typeGroups" :key="g.name" class="rd-group">
          <div class="rd-group-name">{{ g.name }}</div>
          <div class="rd-types">
            <button
              v-for="t in g.items"
              :key="t.key"
              type="button"
              class="rd-type"
              :class="{ on: addingType === t.key }"
              :aria-pressed="addingType === t.key"
              :title="t.hint"
              @click="addingType = t.key"
            >
              <el-icon class="rd-type-icon"><component :is="ICONS[t.icon] || Histogram" /></el-icon>
              <span class="rd-type-label">{{ t.label }}</span>
            </button>
          </div>
        </div>
        <el-button type="primary" size="small" :icon="Plus" class="rd-add-btn" @click="addBlock()">
          添加「{{ labelOf(addingType) }}」
        </el-button>

        <div class="rd-panel-title rd-mt">数据源（{{ REPORT_SOURCES.length }}）</div>
        <div class="rd-src-list">
          <div v-for="s in REPORT_SOURCES" :key="s.id" class="rd-src" :class="{ on: selected && selected.sourceId === s.id }">
            <div class="rd-src-head">
              <span class="rd-src-name">{{ s.name }}</span>
              <el-dropdown trigger="click" @command="(type) => addWithSource(s, type)">
                <el-button link type="primary" size="small" :icon="Plus" title="用此数据源新建图表" :aria-label="`使用${s.name}新建图表`" @click.stop />
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-for="k in s.kinds" :key="k" :command="k">
                      用「{{ labelOf(k) }}」展示
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
            <div class="rd-src-desc">{{ s.desc }}</div>
            <div class="rd-src-kinds">
              <el-tag v-for="k in s.kinds" :key="k" size="small" type="info" effect="plain">
                {{ labelOf(k) }}
              </el-tag>
            </div>
          </div>
        </div>
      </aside>

      <!-- 中：画布 -->
      <main class="rd-canvas">
        <div class="rd-canvas-bar">
          <span class="rd-hint">{{ previewMode ? '预览模式：与实际保存效果一致' : '选择图表块后调整属性；拖动卡片或使用移动按钮调整顺序' }}</span>
          <span class="rd-ops">
            <el-button size="small" :icon="Refresh" @click="resetDefault">恢复默认</el-button>
            <el-button size="small" :type="previewMode ? 'primary' : 'default'" @click="previewMode = !previewMode">
              {{ previewMode ? '退出预览' : '预览' }}
            </el-button>
          </span>
        </div>

        <div v-if="!draft.length" class="rd-empty">
          <div class="rd-empty-title">还没有图表块</div>
          <div>在左侧选一个图表类型，点「添加」；或直接点数据源右边的 <b>+</b> 用该数据源新建</div>
        </div>

        <div class="rd-grid">
          <div
            v-for="(blk, i) in draft"
            :key="blk.id"
            class="rd-blk"
            :class="{
              span2: blk.span === 2,
              on: !previewMode && blk.id === selectedId,
              'is-drag': dragIndex === i,
              'is-over': dragOver === i && dragIndex !== i
            }"
            :draggable="!previewMode"
            @dragstart="onDragStart(i, $event)"
            @dragover.prevent="onDragOver(i)"
            @drop.prevent="onDrop(i)"
            @dragend="onDragEnd"
            @click="!previewMode && (selectedId = blk.id)"
          >
            <div class="rd-blk-head">
              <el-icon v-if="!previewMode" class="rd-drag"><Rank /></el-icon>
              <button v-if="!previewMode" type="button" class="rd-select-block" :aria-pressed="blk.id === selectedId" :aria-label="`选择图表 ${blk.title}，第 ${i + 1} 项`" @click.stop="selectedId = blk.id">{{ blk.title }}</button>
              <b v-else>{{ blk.title }}</b>
              <span class="rd-blk-type">{{ labelOf(blk.type) }}</span>
              <span v-if="!previewMode" class="rd-blk-ops" @click.stop>
                <el-button link size="small" :aria-disabled="i === 0" :aria-label="`上移图表 ${blk.title}，第 ${i + 1} 项`" @click="moveBlock(blk, -1, $event)">上移</el-button>
                <el-button link size="small" :aria-disabled="i === draft.length - 1" :aria-label="`下移图表 ${blk.title}，第 ${i + 1} 项`" @click="moveBlock(blk, 1, $event)">下移</el-button>
                <el-button link size="small" @click="toggleSpan(blk)" :title="blk.span === 2 ? '改为半栏' : '改为整栏'">
                  {{ blk.span === 2 ? '半栏' : '整栏' }}
                </el-button>
                <el-button link size="small" :icon="CopyDocument" title="复制该块" :aria-label="`复制图表 ${blk.title}，第 ${i + 1} 项`" @click="duplicate(blk)" />
                <el-button link size="small" :icon="Delete" title="删除该块" :aria-label="`删除图表 ${blk.title}，第 ${i + 1} 项`" @click="removeBlock(blk)" />
              </span>
            </div>
            <ReportChart :type="blk.type" :source="sourceFor(blk.sourceId)" />
          </div>
        </div>
      </main>

      <!-- 右：属性 -->
      <aside v-if="!previewMode" class="rd-right">
        <template v-if="selected">
          <div class="rd-panel-title">图表属性</div>
          <div class="rd-field">
            <label>标题</label>
            <el-input v-model="selected.title" size="small" maxlength="30" show-word-limit />
          </div>
          <div class="rd-field">
            <label>图表类型</label>
            <el-select :model-value="selected.type" size="small" style="width: 100%" @change="v => onTypeChange(selected, v)">
              <el-option v-for="t in REPORT_BLOCK_TYPES" :key="t.key" :label="t.label" :value="t.key" />
            </el-select>
          </div>
          <div class="rd-field">
            <label>数据源</label>
            <el-select v-model="selected.sourceId" size="small" style="width: 100%">
              <el-option v-for="s in sourceOptions" :key="s.id" :label="s.name" :value="s.id" />
            </el-select>
            <div v-if="!sourceOptions.length" class="rd-warn">该图表类型没有匹配的数据源，请更换类型</div>
          </div>
          <div class="rd-field">
            <label>宽度</label>
            <el-radio-group v-model="selected.span" size="small">
              <el-radio-button :value="1">半栏</el-radio-button>
              <el-radio-button :value="2">整栏</el-radio-button>
            </el-radio-group>
          </div>
          <div class="rd-field">
            <el-button size="small" :icon="CopyDocument" style="width: 100%" @click="duplicate(selected)">复制该图表块</el-button>
          </div>
        </template>
        <div v-else class="rd-empty rd-empty-side">选中一个图表块后在此调整属性</div>
      </aside>
      <aside v-else class="rd-right rd-right-preview">
        <div class="rd-panel-title">报表信息</div>
        <div class="rd-meta">
          <div><span>图表块</span><b>{{ draft.length }}</b></div>
          <div><span>半栏</span><b>{{ draft.filter(b => b.span === 1).length }}</b></div>
          <div><span>整栏</span><b>{{ draft.filter(b => b.span === 2).length }}</b></div>
        </div>
        <div class="rd-panel-title rd-mt">保存后</div>
        <ul class="rd-notes">
          <li>布局保存在浏览器本地（localStorage），刷新后仍在</li>
          <li>统计页筛选结果变化时，明细表数据随之更新</li>
          <li>可随时回到设计器增删图表块</li>
        </ul>
      </aside>
    </div>

  </PageFrame>
</template>

<style scoped>
.rd-page { min-width: 0; }
.rd-root { display: flex; gap: 14px; min-height: 460px; height: calc(100vh - 200px); }
@media (max-width: 1100px) {
  .rd-root { height: auto; min-height: 0; flex-direction: column; }
  .rd-left, .rd-right { width: 100% !important; max-height: 320px; }
  .rd-canvas { min-height: 400px; }
}
.rd-left, .rd-right {
  width: 268px; flex: none; border: 1px solid #e6e6e7; border-radius: 6px;
  padding: 12px; overflow: auto; background: #f7f7f8;
}
.rd-canvas { flex: 1; min-width: 0; container-type: inline-size; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px; overflow: auto; }
.rd-panel-title { font-size: 13px; font-weight: 600; color: #3c4450; margin-bottom: 8px; }
.rd-mt { margin-top: 16px; }

/* 图表类型 */
.rd-group { margin-bottom: 8px; }
.rd-group-name { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin: 2px 0 5px; }
.rd-types { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.rd-type {
  display: flex; align-items: center; gap: 6px;
  border: 1px solid #e6e6e7; border-radius: 5px; padding: 6px 8px;
  background: #fff; cursor: pointer; font-size: 12px; color: #3c4450;
  transition: all .12s;
}
.rd-type:hover { border-color: #b9c8e8; }
.rd-type { width: 100%; text-align: left; font: inherit; }
.rd-type:focus-visible, .rd-select-block:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: 2px; }
.rd-type.on { border-color: #5B8FF9; background: #eef4fe; color: #2f6fd0; box-shadow: 0 0 0 1px #5B8FF9 inset; }
.rd-type-icon { font-size: 14px; }
.rd-type-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rd-add-btn { width: 100%; margin-top: 6px; }

/* 数据源 */
.rd-src-list { display: flex; flex-direction: column; gap: 8px; }
.rd-src { border: 1px solid #e6e6e7; border-radius: 6px; padding: 8px 10px; background: #fff; }
.rd-src.on { border-color: #5B8FF9; box-shadow: 0 0 0 1px #5B8FF9 inset; }
.rd-src-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.rd-src-name { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); font-weight: 600; color: #24242d; }
.rd-src-desc { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin: 2px 0 5px; }
.rd-src-kinds { display: flex; flex-wrap: wrap; gap: 4px; }

/* 画布 */
.rd-canvas-bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
.rd-hint { font-size: 12px; color: var(--ctms-text-2); }
.rd-ops { display: flex; gap: 8px; }
.rd-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.rd-blk {
  min-width: 0; border: 1px solid #e6e6e7; border-radius: 6px; padding: 10px 12px; background: #fff;
  cursor: pointer; transition: border-color .12s, box-shadow .12s;
}
.rd-blk.span2 { grid-column: span 2; }
.rd-blk.on { border-color: #5B8FF9; box-shadow: 0 0 0 1px #5B8FF9 inset; }
.rd-blk.is-drag { opacity: .5; }
.rd-blk.is-over { border-top: 2px solid #5B8FF9; }
.rd-blk-head { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
.rd-blk-head b { font-size: 13px; color: #24242d; }
.rd-select-block { padding: 0; border: 0; background: transparent; color: #24242d; font-size: 13px; font-weight: 700; text-align: left; cursor: pointer; }
.rd-drag { color: #b4b7bd; cursor: grab; }
.rd-blk-type { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.rd-blk-ops { margin-left: auto; display: flex; flex-wrap: wrap; align-items: center; gap: 2px; }
.rd-blk-ops [aria-disabled="true"] { opacity: .45; cursor: not-allowed; }
.rd-empty { padding: 60px 20px; text-align: center; color: var(--ctms-text-2); font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.rd-empty-title { font-size: 14px; font-weight: 600; color: #50505b; margin-bottom: 4px; }
.rd-empty-side { padding: 30px 0; }

/* 属性 */
.rd-field { margin-bottom: 14px; }
.rd-field label { display: block; font-size: 12px; color: #50505b; margin-bottom: 5px; }
.rd-warn { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #e86452; margin-top: 5px; }
.rd-right-preview { background: #fff; }
.rd-meta { display: flex; flex-direction: column; gap: 6px; }
.rd-meta div { display: flex; justify-content: space-between; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; }
.rd-meta b { color: #24242d; }
.rd-notes { margin: 0; padding-left: 16px; font-size: 12px; color: #50505b; line-height: 1.9; }
.rd-foot { display: flex; gap: 8px; }
</style>

<style scoped>
@container (max-width: 600px) { .rd-grid { grid-template-columns: minmax(0, 1fr); } .rd-blk.span2 { grid-column: auto; } }
</style>
