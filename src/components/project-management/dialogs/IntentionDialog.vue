<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { projectTypeOptions, getProjectTypeConfig } from '../../../data/projectTypeConfig.js'
import { INTENTION_SOURCES } from '../../../data/projectManagement.js'
import {
  sponsorOptions,
  piOptions,
  departmentOptions,
  withCurrent
} from '../../../data/materialReviewOptions.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  available: { type: Boolean, default: false },
  form: { type: Object, required: true }
})
const emit = defineEmits(['update:modelValue', 'submit'])
const { markBaseline } = useFormLeaveGuard(() => props.form, () => props.modelValue, () => {})
defineExpose({ markBaseline })
const typeConfig = computed(() => getProjectTypeConfig(props.form.projectType))

/**
 * 三个下拉的候选值（jack 2026-10-20）
 *
 * · 申办方 / 拟任 PI：**可输可选** ✓ —— 档案里没有的新单位/新研究者也能录 ✓
 * · 专业科室：**只能选** ✓ —— 受控词表，避免「肿瘤科 / 肿瘤内科 / 肿瘤中心」三种写法 ✗
 * 编辑历史数据时，把当前值补进候选（否则会显示空白 ✗）
 */
const sponsorList = computed(() => withCurrent(sponsorOptions, props.form.sponsor))
const piList = computed(() => withCurrent(piOptions, props.form.pi))
const departmentList = computed(() => withCurrent(departmentOptions, props.form.department))

watch(
  () => props.form.projectType,
  () => {
    if (!typeConfig.value.subTypes.includes(props.form.projectSubType)) {
      props.form.projectSubType = typeConfig.value.subTypes[0]
    }
  },
  { immediate: true, flush: 'sync' }
)
markBaseline()
</script>

<template>
  <PageFrame kind="workspace" class="intention-create-page">
    <PageHeader title="新建材料评审">
      <template #back><PageBackButton @click="emit('update:modelValue', false)">返回材料评审</PageBackButton></template>
    </PageHeader>
    <template v-if="available">
    <el-form label-position="top" class="two-column-form" @submit.prevent>
      <el-form-item label="项目名称" class="span-2"><el-input v-model="form.projectName" /></el-form-item>
      <el-form-item :label="typeConfig.sponsorLabel">
        <el-select
          v-model="form.sponsor"
          filterable
          allow-create
          default-first-option
          clearable
          placeholder="从档案选，或直接输入新单位"
          style="width: 100%"
        >
          <el-option v-for="s in sponsorList" :key="s" :label="s" :value="s" />
        </el-select>
      </el-form-item>
      <el-form-item label="项目大类">
        <el-select v-model="form.projectType">
          <el-option
            v-for="item in projectTypeOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="研究类型" class="span-2">
        <div class="project-type-subtype-row">
          <el-select v-model="form.projectSubType" style="width: 280px; max-width: 100%">
            <el-option v-for="item in typeConfig.subTypes" :key="item" :label="item" :value="item" />
          </el-select>
          <span class="project-type-description">{{ typeConfig.description }}</span>
        </div>
      </el-form-item>
      <el-form-item label="拟任PI">
        <el-select
          v-model="form.pi"
          filterable
          allow-create
          default-first-option
          clearable
          placeholder="从研究者档案选，或直接输入"
          style="width: 100%"
        >
          <el-option v-for="p in piList" :key="p" :label="p" :value="p" />
        </el-select>
      </el-form-item>
      <el-form-item label="专业科室">
        <el-select
          v-model="form.department"
          filterable
          clearable
          placeholder="选择临床科室"
          style="width: 100%"
        >
          <el-option v-for="d in departmentList" :key="d" :label="d" :value="d" />
        </el-select>
      </el-form-item>
      <el-form-item label="材料来源">
        <el-select v-model="form.source">
          <el-option v-for="item in INTENTION_SOURCES" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
      <el-form-item label="GCP 资质">
        <el-switch v-model="form.gcpCertified" active-text="已具备" inactive-text="待补充" />
      </el-form-item>
      <el-form-item label="联系人" class="span-2"><el-input v-model="form.contact" placeholder="姓名 / 手机 / 邮箱" /></el-form-item>
      <el-form-item label="计划入组（例）">
        <el-input-number v-model="form.plannedEnrollment" :min="1" :max="5000" controls-position="right" style="width: 100%" />
      </el-form-item>
      <el-form-item label="研究周期（月）">
        <el-input-number v-model="form.durationMonths" :min="1" :max="120" controls-position="right" style="width: 100%" />
      </el-form-item>
      <el-form-item label="经费预算" class="span-2"><el-input v-model="form.budget" placeholder="如：¥ 3,200,000" /></el-form-item>
      <el-form-item label="评审说明" class="span-2"><el-input v-model="form.remark" type="textarea" :rows="3" /></el-form-item>
    </el-form>
    <div class="intention-create-actions">
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" @click="emit('submit')">提交新建材料评审</el-button>
    </div>
    </template>
    <el-empty v-else description="当前角色无权新建材料评审" />
  </PageFrame>
</template>

<style scoped>
.intention-create-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.intention-create-page .two-column-form { max-width: 1000px; background: #fff; padding: 20px; }
.intention-create-actions { max-width: 1000px; display: flex; justify-content: flex-end; gap: 8px; padding-top: 16px; }
@media (max-width: 767px) {
  .intention-create-page .two-column-form { padding: 12px; grid-template-columns: minmax(0, 1fr); }
  .intention-create-page .two-column-form .span-2 { grid-column: auto; }
  .project-type-subtype-row { flex-wrap: wrap; }
}
</style>
