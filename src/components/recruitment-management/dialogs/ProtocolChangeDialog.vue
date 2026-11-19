<template>
  <section class="protocol-change-page">
    <header><el-button link type="primary" @click="emit('update:modelValue', false)">← 返回方案与研究设计</el-button><h1>方案变更登记</h1></header>
    <el-alert v-if="!allowed" title="当前项目或角色无法登记变更，草稿已保留" type="warning" :closable="false" />
    <div v-show="allowed">
    <div class="pc-intro">
      <el-icon><InfoFilled /></el-icon>
      <span>
        依据 <b>GCP 2020 / ICH E6</b>：实质性变更须伦理批准后方可实施；若新信息可能影响受试者继续参与，
        须<b>重新获取知情同意</b>。非实质性变更走简化审查、不需重签知情（2026 修订稿导向）。
        登记后系统会按变更性质与涉及章节自动生成待办清单。
      </span>
    </div>

    <el-form label-position="top" class="pc-form">
      <div class="pc-row">
        <el-form-item label="变更性质" required>
          <el-radio-group v-model="form.type">
            <el-radio-button v-for="t in CHANGE_TYPES" :key="t.value" :value="t.value">{{ t.label }}</el-radio-button>
          </el-radio-group>
          <div class="pc-hint">{{ typeHint }}</div>
        </el-form-item>
        <el-form-item label="是否影响已入组受试者">
          <el-switch v-model="form.needReconsent" active-text="影响（需重新知情）" inactive-text="不影响" />
          <div class="pc-hint">勾选后才会生成「已入组受试者重新知情」待办</div>
        </el-form-item>
      </div>

      <el-form-item label="变更涉及章节（可多选）">
        <el-checkbox-group v-model="form.sections" class="pc-sections">
          <el-checkbox v-for="s in CHANGE_SECTIONS" :key="s.key" :value="s.key" border size="small">{{ s.label }}</el-checkbox>
        </el-checkbox-group>
      </el-form-item>

      <el-form-item label="变更说明">
        <el-input v-model="form.note" type="textarea" :rows="2" placeholder="如：主要终点由 ORR 改为 PFS；给药方案由 q3w 改为 q4w" />
      </el-form-item>
    </el-form>

    <!-- 影响评估（自动推导） -->
    <div class="pc-impact-head">
      <b>影响评估</b>
      <span v-if="impacts.length">本次变更需处理 <b>{{ summary.total }}</b> 项，其中 <b class="pc-block">{{ summary.blocking }}</b> 项为实施前阻断项</span>
      <span v-else>选择变更性质后自动生成</span>
    </div>

    <div v-if="impacts.length" class="pc-impact-body">
      <div v-for="g in groups" :key="g.name" class="pc-group">
        <div class="pc-group-name">{{ g.name }}（{{ g.items.length }}）</div>
        <div v-for="it in g.items" :key="it.key" class="pc-item" :class="{ 'is-block': it.blocking }">
          <span class="pc-item-name">{{ it.name }}</span>
          <el-tag v-if="it.blocking" type="danger" effect="plain" size="small">阻断</el-tag>
          <span class="pc-item-owner">{{ it.owner }}</span>
          <span class="pc-item-why">{{ it.why }}</span>
        </div>
      </div>
    </div>

    <footer class="pc-actions">
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :disabled="!form.type" @click="save">登记并生成待办</el-button>
    </footer>
    </div>

    <SignatureDialog
      v-model="sigVisible"
      target="方案变更"
      :target-id="doc?.name || ''"
      meaning="确认方案变更登记"
      :content="{ doc: doc?.name, type: form.type, sections: form.sections, needReconsent: form.needReconsent, note: form.note }"
      signer="钱某"
      signer-role="医学部"
      @signed="onSigned"
    />
  </section>
</template>

<script setup>
/**
 * 方案变更登记（2026-10-26）
 *
 * 一次登记做三件事：
 *   ① 判性质（实质性 / 非实质性）—— 决定走会议审查还是简化审查、要不要重签知情；
 *   ② 选章节 —— 决定 CRF/SAP/合同/药品等执行类待办；
 *   ③ 勾「影响已入组受试者」—— 决定是否生成重知情待办。
 * 右侧实时预览影响清单，登记后落到方案页的「变更待办」面板。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { InfoFilled } from '@element-plus/icons-vue'
import SignatureDialog from '../../common/SignatureDialog.vue'
import {
  CHANGE_TYPES, CHANGE_SECTIONS, IMPACT_GROUPS,
  deriveImpacts, impactSummary
} from '../../../data/protocolAmendment.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  allowed: { type: Boolean, default: false },
  /** 当前方案文档（name / version） */
  doc: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'save'])

const form = reactive({ type: '实质性', sections: [], needReconsent: false, note: '' })
const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markSaved: markBaseline })

watch(() => props.modelValue, v => {
  if (!v) return
  form.type = '实质性'
  form.sections = []
  form.needReconsent = false
  form.note = ''
  markBaseline()
}, { immediate: true })

const typeHint = computed(() => (CHANGE_TYPES.find(t => t.value === form.type) || {}).hint || '')
const impacts = computed(() => deriveImpacts(form.type, form.sections, form.needReconsent))
const summary = computed(() => impactSummary(impacts.value))
const groups = computed(() => IMPACT_GROUPS
  .map(name => ({ name, items: impacts.value.filter(i => i.group === name) }))
  .filter(g => g.items.length))

/** 方案变更影响受试者权益：登记前必须电子签名（2026-10-27） */
const sigVisible = ref(false)
watch(() => props.allowed, allowed => { if (!allowed) sigVisible.value = false })
function save() {
  if (!props.allowed) return ElMessage.warning('当前项目或角色无法登记变更')
  if (!form.type) return ElMessage.warning('请选择变更性质')
  if (!impacts.value.length) return ElMessage.warning('当前条件下没有生成待办，请检查变更章节')
  sigVisible.value = true
}
function doSave() {
  emit('save', {
    type: form.type,
    sections: [...form.sections],
    needReconsent: form.needReconsent,
    note: form.note.trim(),
    docId: props.doc?.id,
    docName: props.doc?.name || '',
    fromVersion: props.doc?.version || '',
    impacts: impacts.value.map(i => ({ ...i }))
  })
}
function onSigned() {
  sigVisible.value = false
  if (!props.allowed) return ElMessage.warning('当前项目或角色无法登记变更')
  doSave()
}
</script>

<style scoped>
.protocol-change-page { min-width: 0; height: 100%; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.protocol-change-page h1 { margin: 8px 0 20px; font-size: 24px; }
.pc-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
.pc-intro {
  display: flex; gap: 9px; padding: 10px 12px; border-radius: 6px;
  background: #eef4fe; border: 1px solid #d6e2f8; color: #2f5d9e;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); margin-bottom: 14px;
}
.pc-intro .el-icon { margin-top: 3px; flex: none; }
.pc-form :deep(.el-form-item) { margin-bottom: 12px; }
.pc-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
@media (max-width: 767px) { .protocol-change-page { padding: 12px; } .pc-row { grid-template-columns: minmax(0, 1fr); } }
.pc-hint { margin-top: 4px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }
.pc-sections { display: flex; flex-wrap: wrap; gap: 6px; }
.pc-sections :deep(.el-checkbox) { margin-right: 0; }

.pc-impact-head {
  display: flex; align-items: baseline; gap: 10px; margin: 6px 0 8px;
  padding-top: 10px; border-top: 1px dashed #e6e6e7;
}
.pc-impact-head b { font-size: 13px; color: #24242d; }
.pc-impact-head span { font-size: 12px; color: var(--ctms-text-2); }
.pc-block { color: #c45656; }

.pc-impact-body { max-height: 300px; overflow: auto; border: 1px solid #eceef2; border-radius: 6px; padding: 10px 12px; }
.pc-group { margin-bottom: 8px; }
.pc-group-name { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin: 4px 0 5px; }
.pc-item {
  display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap;
  padding: 5px 8px; border-radius: 4px; font-size: 12px; background: #fafbfc; margin-bottom: 4px;
}
.pc-item.is-block { background: #fdf4f4; }
.pc-item-name { font-weight: 500; color: #24242d; }
.pc-item-owner { color: #50505b; }
.pc-item-why { flex: 1; min-width: 200px; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
</style>
