<script setup>
import { labOptions, sourceOptions } from '../../data/recruitmentManagement.js'

defineProps({ modelValue: { type: Object, required: true } })
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div class="recruitment-search-panel recruitment-criteria-panel">
    <div class="recruitment-search-head">
      <div>
        <strong>结构化筛选条件</strong>
        <span>按年龄、诊断、检验指标、用药史和数据来源配置实时匹配规则</span>
      </div>
      <div class="engine-state"><i></i> 保存后进入实时匹配</div>
    </div>

    <el-form label-position="top" class="recruitment-search-form" @submit.prevent>
      <div class="recruitment-search-grid">
        <el-form-item label="年龄范围">
          <div class="age-range-row">
            <el-input-number :model-value="modelValue.ageMin" :min="0" :max="120" controls-position="right" @update:model-value="v => emit('update:modelValue', { ...modelValue, ageMin: v })" />
            <span>条</span>
            <el-input-number :model-value="modelValue.ageMax" :min="0" :max="120" controls-position="right" @update:model-value="v => emit('update:modelValue', { ...modelValue, ageMax: v })" />
          </div>
        </el-form-item>

        <el-form-item label="ICD-10 诊断编码">
          <el-input :model-value="modelValue.icd10" clearable placeholder="分C34 / I48" @update:model-value="v => emit('update:modelValue', { ...modelValue, icd10: v })" />
        </el-form-item>

        <el-form-item label="诊断关键词">
          <el-input :model-value="modelValue.diagnosis" clearable placeholder="分肺癌 / 房颤 / 淋巴瘤" @update:model-value="v => emit('update:modelValue', { ...modelValue, diagnosis: v })" />
        </el-form-item>

        <el-form-item label="实验室指标">
          <el-select :model-value="modelValue.labItem" clearable placeholder="请选择指标" @update:model-value="v => emit('update:modelValue', { ...modelValue, labItem: v })">
            <el-option v-for="item in labOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>

        <el-form-item label="指标条件">
          <div class="lab-condition-row">
            <el-select :model-value="modelValue.labOperator" @update:model-value="v => emit('update:modelValue', { ...modelValue, labOperator: v })">
              <el-option label=">=" value=">=" /><el-option label=">" value=">" /><el-option label="<=" value="<=" /><el-option label="<" value="<" /><el-option label="=" value="=" />
            </el-select>
            <el-input-number :model-value="modelValue.labValue" :controls="false" placeholder="数值" @update:model-value="v => emit('update:modelValue', { ...modelValue, labValue: v })" />
          </div>
        </el-form-item>

        <el-form-item label="排除用药 / 用药受限">
          <el-input :model-value="modelValue.medication" clearable placeholder="药品名/ 药物类别" @update:model-value="v => emit('update:modelValue', { ...modelValue, medication: v })" />
        </el-form-item>

        <el-form-item label="用药条件">
          <el-select :model-value="modelValue.medicationRule" @update:model-value="v => emit('update:modelValue', { ...modelValue, medicationRule: v })">
            <el-option label="包含该用药" value="INCLUDE" />
            <el-option label="排除该用药（NOT）" value="NOT" />
          </el-select>
        </el-form-item>

        <el-form-item label="条件逻辑">
          <el-select :model-value="modelValue.logicMode" @update:model-value="v => emit('update:modelValue', { ...modelValue, logicMode: v })">
            <el-option label="AND（全部满足）" value="AND" />
            <el-option label="OR（任一满足）" value="OR" />
          </el-select>
        </el-form-item>

        <el-form-item label="数据来源" class="source-field">
          <el-select :model-value="modelValue.sources" multiple collapse-tags collapse-tags-tooltip placeholder="住院 / 门诊 / 出院 / 检验检查" @update:model-value="v => emit('update:modelValue', { ...modelValue, sources: v })">
            <el-option v-for="item in sourceOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
      </div>
    </el-form>
  </div>
</template>
