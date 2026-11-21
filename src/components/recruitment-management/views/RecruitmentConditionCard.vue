<script setup>
import { Rank } from '@element-plus/icons-vue'
import { CONDITION_FIELDS, conditionText } from '../../../utils/hospitalRecruitmentConditions.js'

defineProps({
  condition: { type: Object, required: true },
  zone: { type: String, required: true },
  first: Boolean,
  last: Boolean
})
const emit = defineEmits(['edit', 'shift', 'transfer', 'remove'])
</script>

<template>
  <el-card shadow="never" class="condition-card" :data-condition="condition.id" :data-field="condition.field">
    <div class="condition-head">
      <span class="condition-handle" title="拖动条件" aria-hidden="true"><el-icon><Rank /></el-icon></span>
      <strong>{{ CONDITION_FIELDS[condition.field].label }}</strong>
    </div>
    <div class="condition-fields">
      <template v-if="condition.field === 'age'">
        <label>最低周岁 <el-input-number :model-value="condition.value.min" :controls="false"
          :aria-label="'最低周岁'" @update:model-value="min => emit('edit', { value: { ...condition.value, min } })" /></label>
        <label>最高周岁 <el-input-number :model-value="condition.value.max" :controls="false"
          :aria-label="'最高周岁'" @update:model-value="max => emit('edit', { value: { ...condition.value, max } })" /></label>
        <small>区间包含两端</small>
      </template>
      <label v-else-if="condition.field === 'sex'">性别
        <el-select :model-value="condition.value" aria-label="性别" @update:model-value="value => emit('edit', { value })">
          <el-option label="女" value="female" /><el-option label="男" value="male" />
        </el-select>
      </label>
      <template v-else>
        <label>病史对象
          <el-select :model-value="condition.subject" aria-label="病史对象" @update:model-value="subject => emit('edit', { subject })">
            <el-option label="本人" value="self" /><el-option label="亲属" value="family" />
          </el-select>
        </label>
        <label>病史取值
          <el-select :model-value="condition.value" aria-label="病史取值" @update:model-value="value => emit('edit', { value })">
            <el-option label="有病史" value="yes" /><el-option label="无病史" value="no" />
          </el-select>
        </label>
      </template>
    </div>
    <div class="condition-actions" role="group" :aria-label="conditionText(condition) + '操作'">
      <el-button size="small" :disabled="first" @click="emit('shift', -1)">上移</el-button>
      <el-button size="small" :disabled="last" @click="emit('shift', 1)">下移</el-button>
      <el-button size="small" @click="emit('transfer')">{{ zone === 'include' ? '移至排除' : '移至纳入' }}</el-button>
      <el-button size="small" text type="danger" @click="emit('remove')">移除</el-button>
    </div>
  </el-card>
</template>

<style scoped>
.condition-card :deep(.el-card__body) { display: grid; gap: 8px; padding: 10px; }
.condition-head { display: flex; align-items: center; gap: 8px; }
.condition-handle { display: inline-flex; align-items: center; padding: 5px; cursor: grab; color: var(--ctms-text-2); touch-action: none; }
.condition-fields, .condition-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; }
.condition-fields label { display: grid; flex: 1 1 90px; gap: 4px; min-width: 0; }
.condition-fields :is(.el-input-number, .el-select) { width: 100%; }
.condition-fields small { width: 100%; color: var(--ctms-text-2); }
.condition-actions :deep(.el-button) { margin: 0; }
@media (max-width: 767px) { .condition-handle { display: none; } }
</style>
