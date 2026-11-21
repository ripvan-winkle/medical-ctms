<script setup>
import { nextTick, ref } from 'vue'
import { Rank } from '@element-plus/icons-vue'
import { VueDraggable } from 'vue-draggable-plus'
import RecruitmentConditionCard from './RecruitmentConditionCard.vue'
import { CONDITION_FIELDS, createRecruitmentCondition } from '../../../utils/hospitalRecruitmentConditions.js'

const included = defineModel('included', { type: Array, required: true })
const excluded = defineModel('excluded', { type: Array, required: true })
const palette = Object.entries(CONDITION_FIELDS).map(([field, { label }]) => ({ field, label }))
const group = 'hospital-recruitment-conditions'
const zones = [
  { key: 'include', label: '纳入条件', hint: '全部满足', list: included },
  { key: 'exclude', label: '排除条件', hint: '任一命中即冲突', list: excluded }
]
let sequence = 0
const root = ref(null)

function clone(item) {
  return createRecruitmentCondition(item.field, `condition-${++sequence}`)
}

function add(item, zone) {
  const condition = clone(item)
  zone.list.value = [...zone.list.value, condition]
  restoreFocus(condition.id)
}

function restoreFocus(id, action = 'input', fallbackField = '') {
  nextTick(() => {
    const card = root.value?.querySelector(`[data-condition="${id}"]`)
    const target = action === 'shift'
      ? card?.querySelector('.condition-actions button:not([disabled])')
      : card?.querySelector('input')
    const fallback = root.value?.querySelector(`[data-material="${fallbackField}"] button`)
    ;(target || fallback)?.focus({ preventScroll: true })
  })
}

function edit(zone, index, fields) {
  zone.list.value = zone.list.value.map((item, current) =>
    current === index ? { ...item, ...fields, source: 'edited' } : item)
}

function shift(zone, index, offset) {
  const items = [...zone.list.value]
  const target = index + offset
  if (target < 0 || target >= items.length) return
  const [condition] = items.splice(index, 1)
  items.splice(target, 0, condition)
  zone.list.value = items
  restoreFocus(condition.id, 'shift')
}

function remove(zone, index) {
  const { id, field } = zone.list.value[index]
  zone.list.value = zone.list.value.filter(item => item.id !== id)
  restoreFocus(zone.list.value[Math.min(index, zone.list.value.length - 1)]?.id, 'input', field)
}

function transfer(zone, index) {
  const condition = zone.list.value[index]
  const other = zones.find(item => item.key !== zone.key)
  zone.list.value = zone.list.value.filter(item => item.id !== condition.id)
  other.list.value = [...other.list.value, condition]
  restoreFocus(condition.id)
}
</script>

<template>
  <div ref="root" class="condition-builder">
    <section aria-labelledby="recruitment-palette">
      <h2 id="recruitment-palette">条件素材</h2>
      <VueDraggable :model-value="palette" :group="{ name: group, pull: 'clone', put: false }" :sort="false"
        :clone="clone" handle=".palette-handle" :force-fallback="true" class="condition-palette">
        <el-card v-for="item in palette" :key="item.field" :data-material="item.field" shadow="never">
          <div class="palette-title">
            <span class="palette-handle" title="拖动素材" aria-hidden="true"><el-icon><Rank /></el-icon></span>
            <strong>{{ item.label }}</strong>
          </div>
          <div class="palette-actions">
            <el-button v-for="zone in zones" :key="zone.key" size="small" :aria-label="`添加${item.label}到${zone.label}`"
              @click="add(item, zone)">{{ zone.key === 'include' ? '添加纳入' : '添加排除' }}</el-button>
          </div>
        </el-card>
      </VueDraggable>
    </section>
    <section v-for="zone in zones" :key="zone.key" :aria-labelledby="`recruitment-zone-${zone.key}`">
      <h2 :id="`recruitment-zone-${zone.key}`">{{ zone.label }} <small>{{ zone.hint }}</small></h2>
      <VueDraggable v-model="zone.list.value" :group="group" :animation="150" :force-fallback="true"
        handle=".condition-handle" class="condition-zone" :data-zone="zone.key" :class="{ empty: !zone.list.value.length }">
        <RecruitmentConditionCard v-for="(condition, index) in zone.list.value" :key="condition.id"
          :condition="condition" :zone="zone.key" :first="index === 0" :last="index === zone.list.value.length - 1"
          @edit="edit(zone, index, $event)" @shift="shift(zone, index, $event)"
          @transfer="transfer(zone, index)" @remove="remove(zone, index)" />
      </VueDraggable>
    </section>
  </div>
</template>

<style scoped>
.condition-builder { display: grid; grid-template-columns: minmax(175px, .68fr) repeat(2, minmax(0, 1fr)); gap: 12px; }
.condition-builder section { min-width: 0; }
.condition-builder h2 { font-size: var(--ctms-fs-section-title, 16px); margin: 0 0 8px; }
.condition-builder h2 small { color: var(--ctms-text-2); font-size: 12px; font-weight: 400; }
.condition-palette, .condition-zone { display: grid; align-content: start; gap: 8px; }
.condition-zone { border: 1px dashed var(--ctms-border, #dcdfe6); border-radius: 8px; min-height: 110px; padding: 8px; background: var(--ctms-page-bg); }
.condition-zone.empty::before { content: '拖入素材或使用添加按钮'; font-size: 13px; padding: 8px; color: var(--ctms-text-2); pointer-events: none; }
.condition-palette :deep(.el-card__body) { display: grid; gap: 5px; padding: 8px; }
.palette-title, .palette-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; }
.palette-handle { display: inline-flex; padding: 5px; cursor: grab; color: var(--ctms-text-2); touch-action: none; }
.palette-actions :deep(.el-button) { margin: 0; }
@media (max-width: 767px) {
  .condition-builder { grid-template-columns: minmax(0, 1fr); }
  .condition-palette { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .palette-handle { display: none; }
  .condition-zone { min-height: 52px; }
  .condition-zone.empty::before { content: '暂无条件'; }
}
</style>
