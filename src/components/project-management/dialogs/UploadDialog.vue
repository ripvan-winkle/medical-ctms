<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
/**
 * 批量上传立项资料
 *
 * 改动要点（甲方需求 ③「批量上传」）：
 *   原实现只是「选文件 → 传走」，传完不知道落在清单的哪一项，
 *   且「资料目录」是硬编码列表，与项目类型的清单脱节。
 *   现在：文件与**清单条目一一对应**，自动按文件名匹配，匹配不上的手动指定目录，
 *   并做上传前的必备项校验。
 */
import { computed, ref } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { UploadFilled, Delete } from '@element-plus/icons-vue'
import { getProjectDocumentChecklist, checklistDirs } from '../../../data/projectTypeConfig.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  available: { type: Boolean, default: false },
  form: { type: Object, required: true }
})
const emit = defineEmits(['update:modelValue', 'submit'])
const files = ref([])
const { markBaseline } = useFormLeaveGuard(() => files.value, () => props.modelValue, () => {})
markBaseline()
defineExpose({ markBaseline })

/** 当前项目的清单（按项目类型 / 子类型） */
const checklist = computed(() => getProjectDocumentChecklist(props.form.projectType || '药物临床试验', props.form.projectSubType || ''))
const dirs = computed(() => checklistDirs(props.form.projectType || '药物临床试验', props.form.projectSubType || ''))
const requiredItems = computed(() => checklist.value.filter(i => i.required))

/** 已匹配到的清单条目 key */
const matchedKeys = computed(() => new Set(files.value.map(f => f.itemKey).filter(Boolean)))
/** 必备但还没匹配上的条目 */
const missingRequired = computed(() => requiredItems.value.filter(i => !matchedKeys.value.has(i.key)))

/**
 * 按文件名自动匹配清单条目
 * 规则：条目名去掉标点后的前缀片段命中文件名，或条目名里的英文缩写（IB / CRF / EDC）命中。
 */
function autoMatch(fileName) {
  const n = String(fileName || '').toLowerCase().replace(/\s/g, '')
  let best = ''
  let bestLen = 0
  checklist.value.forEach(it => {
    const clean = it.name.replace(/[（）()【】〔〕/、·,，.。\-\s]/g, '')
    for (let len = Math.min(6, clean.length); len >= 3; len--) {
      const frag = clean.slice(0, len).toLowerCase()
      if (frag && n.includes(frag) && len > bestLen) { best = it.key; bestLen = len }
    }
    const abbr = (it.name.match(/[A-Za-z]{2,6}/g) || []).map(x => x.toLowerCase())
    abbr.forEach(a => { if (n.includes(a) && a.length > bestLen) { best = it.key; bestLen = a.length } })
  })
  return best
}

function onPick(f) {
  const raw = f.raw || {}
  const name = f.name || raw.name || '未命名文件'
  const size = f.size || raw.size || 0
  if (files.value.some(x => x.name === name && x.size === size)) return
  files.value.push({ name, size, itemKey: autoMatch(name), dir: '' })
}

function removeFile(i) { files.value.splice(i, 1) }

function itemOf(key) { return checklist.value.find(i => i.key === key) }
function dirOf(key) { const it = itemOf(key); return it ? it.category : '' }
function itemsInDir(dir) { return checklist.value.filter(i => i.category === dir) }

function assignDir(f, dir) {
  f.dir = dir
  const first = checklist.value.find(i => i.category === dir)
  f.itemKey = first ? first.key : ''
}
function assignItem(f, key) {
  f.itemKey = key
  f.dir = dirOf(key)
}

const matchedCount = computed(() => files.value.filter(f => f.itemKey).length)
const pendingCount = computed(() => files.value.length - matchedCount.value)

function sizeText(b) {
  if (!b) return '—'
  return b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`
}

function confirm() {
  if (!props.available || !files.value.length || pendingCount.value) return
  emit('submit', {
    files: files.value.map(f => ({ name: f.name, size: sizeText(f.size), category: f.dir || dirOf(f.itemKey), itemKey: f.itemKey }))
  })
}
</script>

<template>
  <PageFrame kind="workspace" class="project-upload-page">
    <PageHeader title="批量上传立项资料">
      <template #back><PageBackButton @click="emit('update:modelValue', false)">返回立项资料</PageBackButton></template>
    </PageHeader>
    <template v-if="available">
    <div class="up-head">
      <span class="up-proj">{{ form.project || '当前项目' }}</span>
      <span class="up-src">清单来源：{{ form.projectType || '药物临床试验' }}<template v-if="form.projectSubType"> / {{ form.projectSubType }}</template></span>
      <span class="up-stat">共 {{ checklist.length }} 项 · 必备 {{ requiredItems.length }} 项</span>
    </div>

    <el-upload drag action="#" :auto-upload="false" multiple :show-file-list="false" :on-change="onPick">
      <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
      <div class="el-upload__text">拖拽多个文件到此处，或 <em>点击选择</em></div>
      <template #tip>
        <div class="el-upload__tip">
          Mock 模式，仅登记文件元数据，不上传文件内容 · 已选 {{ files.length }} 个文件，自动匹配 {{ matchedCount }} 个<template v-if="pendingCount">，待指定 {{ pendingCount }} 个</template>
        </div>
      </template>
    </el-upload>

    <div v-if="files.length" class="up-list">
      <div class="up-list-head">
        <span>文件</span><span>目录</span><span>对应清单条目</span><span></span>
      </div>
      <div v-for="(f, i) in files" :key="i" class="up-row" :class="{ unmatched: !f.itemKey }">
        <span class="up-file" :title="f.name">{{ f.name }} <em>{{ sizeText(f.size) }}</em></span>
        <el-select :model-value="f.dir || dirOf(f.itemKey)" size="small" placeholder="选目录" style="width:100%" @change="d => assignDir(f, d)">
          <el-option v-for="d in dirs" :key="d" :label="d" :value="d" />
        </el-select>
        <el-select v-model="f.itemKey" size="small" placeholder="指定条目" style="width:100%" @change="k => assignItem(f, k)">
          <el-option v-for="it in (f.dir ? itemsInDir(f.dir) : checklist)" :key="it.key" :label="it.name" :value="it.key" />
        </el-select>
        <el-button link type="danger" size="small" :icon="Delete" @click="removeFile(i)" />
      </div>
    </div>

    <div v-if="missingRequired.length" class="up-warn">
      <strong>必备项还差 {{ missingRequired.length }} 项</strong>
      <span>{{ missingRequired.slice(0, 6).map(i => i.category + ' / ' + i.name).join('；') }}<template v-if="missingRequired.length > 6"> …</template></span>
    </div>
    <div v-else-if="files.length" class="up-ok">必备项已齐（按当前已选文件判断）</div>

    <div class="up-actions">
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :disabled="!matchedCount || !!pendingCount" @click="confirm">登记 {{ matchedCount }} 个文件</el-button>
    </div>
    </template>
    <el-empty v-else description="项目不存在、编号不唯一或当前角色无权操作" />
  </PageFrame>
</template>

<style scoped>
.project-upload-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.up-actions { display: flex; justify-content: flex-end; gap: 8px; padding-top: 16px; }
.up-head { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); flex-wrap: wrap; }
.up-proj { color: #24242d; font-weight: 600; }
.up-src { color: #50505b; }
.up-stat { color: #50505b; background: #f1f1f2; padding: 3px 9px; border-radius: 5px; }
.up-list { margin-top: 12px; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.up-list-head { display: grid; grid-template-columns: minmax(0,1fr) 170px 300px 40px; gap: 8px; padding: 8px 10px; background: #f7f7f8; font-size: 12px; color: var(--ctms-text-2); }
.up-row { display: grid; grid-template-columns: minmax(0,1fr) 170px 300px 40px; gap: 8px; align-items: center; padding: 8px 10px; border-top: 1px solid #f1f1f2; }
.up-row.unmatched { background: #fffaf0; }
.up-file { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.up-file em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #9aa1a8; margin-left: 4px; }
.up-warn { margin-top: 12px; padding: 10px 12px; border-radius: 6px; background: #fbf4e2; color: #8a6a00; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.up-warn strong { display: block; margin-bottom: 3px; }
.up-ok { margin-top: 12px; padding: 10px 12px; border-radius: 6px; background: #f2faf5; color: #2f7d52; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
@media (max-width: 767px) { .up-list-head { display: none; } .up-row { grid-template-columns: minmax(0, 1fr); } .up-file { white-space: normal; overflow-wrap: anywhere; } }
</style>
