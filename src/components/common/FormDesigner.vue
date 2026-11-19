<script setup>
/**
 * 低代码表单设计器（拖拽）
 *
 * 左：字段类型库（拖到画布）
 * 中：画布（可拖动重排、点击选中、删除）
 * 右：属性面板（标签 / 字段名 / 必填 / 占列 / 选项）
 *
 * 产出纯 JSON schema（见 data/formSchema.js），渲染器 FormRenderer 消费它。
 * 只依赖 Vue3 + EP ⇒ 可直接拷到正式项目。
 */
import { computed, nextTick, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { FORM_FIELD_TYPES, OPTION_FIELD_TYPES, blankSchema, newFieldId, nextFieldProp } from '../../data/formSchema.js'
import FormRenderer from './FormRenderer.vue'

const props = defineProps({
  schema: { type: Object, default: null }
})
const emit = defineEmits(['save'])

const local = ref(blankSchema())
const baseline = ref('')
const isDirty = computed(() => JSON.stringify(local.value) !== baseline.value)
defineExpose({ isDirty, reset })
const selectedId = ref('')
const root = ref(null)
const drag = ref({ kind: '', type: '', index: -1 })

function reset() {
  local.value = props.schema ? JSON.parse(JSON.stringify(props.schema)) : blankSchema()
  selectedId.value = local.value.fields?.[0]?.id || ''
  baseline.value = JSON.stringify(local.value)
}
watch(() => props.schema, reset, { immediate: true })

const isEdit = computed(() => Boolean(props.schema?.key))
const selected = computed(() => local.value.fields.find(f => f.id === selectedId.value) || null)

function typeLabel(type) {
  return FORM_FIELD_TYPES.find(t => t.type === type)?.label || type
}

function makeField(type) {
  const base = {
    id: newFieldId(),
    type,
    label: typeLabel(type),
    prop: nextFieldProp(local.value.fields),
    span: 1,
    required: false
  }
  if (type === 'divider') {
    base.label = '分组标题'
    base.prop = ''
    base.span = local.value.layout.columns
  }
  if (OPTION_FIELD_TYPES.includes(type)) base.options = ['选项一', '选项二']
  return base
}

function addField(type, index = -1) {
  const f = makeField(type)
  if (index < 0 || index >= local.value.fields.length) local.value.fields.push(f)
  else local.value.fields.splice(index, 0, f)
  selectedId.value = f.id
}

function removeField(i) {
  const f = local.value.fields[i]
  local.value.fields.splice(i, 1)
  if (f && f.id === selectedId.value) selectedId.value = local.value.fields[0]?.id || ''
}

async function moveField(index, delta) {
  const target = index + delta
  if (target < 0 || target >= local.value.fields.length) return
  const [field] = local.value.fields.splice(index, 1)
  local.value.fields.splice(target, 0, field)
  await nextTick()
  const card = [...(root.value?.querySelectorAll('.fd-field') || [])].find(node => node.dataset.fieldId === String(field.id))
  const control = card?.querySelector(delta < 0 ? '[data-field-action="up"]' : '[data-field-action="down"]')
  ;(control && !control.disabled ? control : card?.querySelector('.fd-field-select'))?.focus()
}

/* ---------- 拖拽 ---------- */
function onPaletteDragStart(type) {
  drag.value = { kind: 'palette', type, index: -1 }
}
function onFieldDragStart(index) {
  drag.value = { kind: 'field', type: '', index }
}
function onDropAt(index) {
  const d = drag.value
  if (d.kind === 'palette') { addField(d.type, index); drag.value = { kind: '', type: '', index: -1 }; return }
  if (d.kind === 'field' && d.index >= 0 && d.index !== index) {
    const [f] = local.value.fields.splice(d.index, 1)
    local.value.fields.splice(index, 0, f)
  }
  drag.value = { kind: '', type: '', index: -1 }
}
function onDropEnd() {
  if (drag.value.kind === 'palette') addField(drag.value.type)
  drag.value = { kind: '', type: '', index: -1 }
}

/* 选项编辑：一行一个 */
const optionsText = computed({
  get: () => (selected.value?.options || []).join('\n'),
  set: v => {
    if (!selected.value) return
    selected.value.options = String(v).split('\n').map(s => s.trim()).filter(Boolean)
  }
})

function save() {
  if (!local.value.name.trim()) return ElMessage.warning('请填写表单名称')
  if (!local.value.key.trim()) return ElMessage.warning('请填写表单标识（如 form://formal-review）')
  if (!local.value.fields.length) return ElMessage.warning('至少添加一个字段')
  const normal = local.value.fields.filter(f => f.type !== 'divider')
  const empty = normal.filter(f => !String(f.prop || '').trim())
  if (empty.length) return ElMessage.warning('有字段未填写字段名')
  const props = normal.map(f => f.prop)
  const dup = [...new Set(props.filter((p, i) => props.indexOf(p) !== i))]
  if (dup.length) return ElMessage.warning(`字段名重复：${dup.join('、')}`)
  emit('save', JSON.parse(JSON.stringify(local.value)))
}
</script>

<template>
  <div ref="root" class="fd">
    <div class="fd-toolbar">
      <el-input v-model="local.name" aria-label="表单名称" placeholder="表单名称" style="width: 200px" />
      <el-input v-model="local.key" aria-label="表单标识" placeholder="form://..." style="width: 280px" :disabled="isEdit" />
      <el-select v-model="local.layout.columns" aria-label="表单列数" style="width: 110px">
        <el-option :value="1" label="1 列" />
        <el-option :value="2" label="2 列" />
        <el-option :value="3" label="3 列" />
      </el-select>
      <el-input-number v-model="local.layout.labelWidth" aria-label="标签宽度（像素）" :min="60" :max="220" :step="10" style="width: 120px" />
      <span class="fd-tip">标签宽 {{ local.layout.labelWidth }}px</span>
      <div class="fd-spacer" />
      <el-button type="primary" @click="save">保存表单</el-button>
    </div>

    <div class="fd-body">
      <aside class="fd-palette">
        <div class="fd-panel-title">字段类型</div>
        <button
          v-for="t in FORM_FIELD_TYPES"
          :key="t.type"
          type="button"
          class="fd-palette-item"
          draggable="true"
          @dragstart="onPaletteDragStart(t.type)"
          @click="addField(t.type)"
        >
          {{ t.label }}
        </button>
        <div class="fd-palette-hint">拖到中间画布，或直接点击添加</div>
      </aside>

      <section class="fd-canvas" @dragover.prevent @drop="onDropEnd">
        <div v-if="!local.fields.length" class="fd-empty">从左侧拖入字段开始设计</div>
        <div
          v-for="(f, i) in local.fields"
          :key="f.id"
          class="fd-field"
          :data-field-id="f.id"
          :class="{ active: f.id === selectedId }"
          draggable="true"
          @dragstart="onFieldDragStart(i)"
          @dragover.prevent
          @drop.stop="onDropAt(i)"
          @click="selectedId = f.id"
        >
          <div class="fd-field-head">
            <button type="button" class="fd-field-select" :aria-label="`选择字段 ${f.label || '未命名'}，第 ${i + 1} 项`" :aria-pressed="f.id === selectedId" @click.stop="selectedId = f.id">
              <span class="fd-field-type">{{ typeLabel(f.type) }}</span>
              <b>{{ f.label || '(未命名)' }}</b>
              <span v-if="f.prop" class="fd-field-prop">{{ f.prop }}</span>
            </button>
            <div class="fd-field-ops">
              <el-button link type="primary" data-field-action="up" :disabled="i === 0" :aria-label="`上移字段 ${f.label || '未命名'}，第 ${i + 1} 项`" @click.stop="moveField(i, -1)">上移</el-button>
              <el-button link type="primary" data-field-action="down" :disabled="i === local.fields.length - 1" :aria-label="`下移字段 ${f.label || '未命名'}，第 ${i + 1} 项`" @click.stop="moveField(i, 1)">下移</el-button>
              <el-button link type="danger" :aria-label="`删除字段 ${f.label || '未命名'}，第 ${i + 1} 项`" @click.stop="removeField(i)">删除</el-button>
            </div>
          </div>
          <div class="fd-field-preview">
            <FormRenderer :schema="{ layout: { columns: 1, labelWidth: 90 }, fields: [f] }" :model-value="{}" readonly />
          </div>
        </div>
      </section>

      <aside class="fd-props">
        <template v-if="selected">
          <div class="fd-panel-title">字段属性</div>
          <el-form label-width="70px" size="small">
            <el-form-item label="类型"><el-input :model-value="typeLabel(selected.type)" disabled /></el-form-item>
            <el-form-item label="标签"><el-input v-model="selected.label" /></el-form-item>
            <el-form-item v-if="selected.type !== 'divider'" label="字段名">
              <el-input v-model="selected.prop" placeholder="formData 的 key" />
            </el-form-item>
            <el-form-item v-if="selected.type !== 'divider'" label="必填">
              <el-switch v-model="selected.required" />
            </el-form-item>
            <el-form-item v-if="['input', 'textarea', 'select'].includes(selected.type)" label="占位">
              <el-input v-model="selected.placeholder" />
            </el-form-item>
            <el-form-item v-if="selected.type !== 'divider'" label="占列">
              <el-input-number v-model="selected.span" :min="1" :max="local.layout.columns" />
            </el-form-item>
            <el-form-item v-if="OPTION_FIELD_TYPES.includes(selected.type)" label="选项">
              <el-input v-model="optionsText" type="textarea" :rows="4" placeholder="一行一个选项" />
            </el-form-item>
          </el-form>
        </template>
        <div v-else class="fd-props-empty">选中一个字段后在这里改属性</div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.fd { display: flex; flex-direction: column; height: 100%; min-height: 0; background: #fff; }
.fd-toolbar { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--ctms-border-light); flex-wrap: wrap; }
.fd-tip { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.fd-spacer { flex: 1; }
.fd-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 150px minmax(0, 1fr) 280px; }
.fd-palette { border-right: 1px solid var(--ctms-border-light); padding: 10px; overflow: auto; }
.fd-panel-title { margin-bottom: 8px; font-size: 12px; font-weight: 600; color: var(--ctms-text-2); }
.fd-palette-item {
  display: block; width: 100%; margin-bottom: 6px; padding: 7px 10px;
  border: 1px solid var(--ctms-border-light); border-radius: 4px; background: #fff;
  font-size: var(--ctms-fs-body);
  line-height: var(--ctms-lh-body); color: var(--ctms-text-1); text-align: left; cursor: grab;
}
.fd-palette-item:hover { border-color: var(--ctms-primary); color: var(--ctms-primary); background: var(--ctms-primary-lighter); }
.fd-palette-hint { margin-top: 10px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); line-height: var(--ctms-lh-aux); }
.fd-canvas { padding: 12px; overflow: auto; background: var(--ctms-page-bg); }
.fd-empty { padding: 40px; text-align: center; color: var(--ctms-text-3); font-size: 13px; border: 1px dashed var(--ctms-border); border-radius: 6px; background: #fff; }
.fd-field { margin-bottom: 10px; border: 1px solid var(--ctms-border-light); border-radius: 6px; background: #fff; cursor: pointer; }
.fd-field.active { border-color: var(--ctms-primary); box-shadow: 0 0 0 2px var(--ctms-primary-light); }
.fd-field-head { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid var(--ctms-border-lighter); }
.fd-field-select { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; border: 0; padding: 2px; background: transparent; text-align: left; cursor: pointer; }
.fd-field-select:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: 2px; }
.fd-field-type { padding: 1px 6px; border-radius: 3px; background: var(--ctms-primary-lighter); color: var(--ctms-primary); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.fd-field-head b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: var(--ctms-text-1); }
.fd-field-prop { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.fd-field-ops { display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto; }
.fd-field-ops :deep(.el-button + .el-button) { margin-left: 0; }
.fd-field-preview { padding: 8px 10px 0; }
.fd-props { border-left: 1px solid var(--ctms-border-light); padding: 10px; overflow: auto; }
.fd-props-empty { padding: 20px 6px; color: var(--ctms-text-3); font-size: 12px; text-align: center; }
@media (max-width: 1100px) {
  .fd { height: auto; }
  .fd-body { display: flex; flex-direction: column; }
  .fd-palette { border-right: 0; border-bottom: 1px solid var(--ctms-border-light); display: flex; flex-wrap: wrap; gap: 6px; overflow: visible; }
  .fd-palette .fd-panel-title, .fd-palette-hint { flex-basis: 100%; }
  .fd-palette-item { width: auto; margin: 0; cursor: pointer; }
  .fd-canvas { overflow: visible; min-height: 220px; }
  .fd-props { border-left: 0; border-top: 1px solid var(--ctms-border-light); overflow: visible; }
}
@media (max-width: 600px) { .fd-toolbar > :deep(.el-input), .fd-toolbar > :deep(.el-select) { max-width: 100%; } .fd-field-head { flex-wrap: wrap; } }
</style>
