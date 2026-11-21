<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { nowText } from '../../../utils/datetime.js'
import { ElMessage } from 'element-plus'
import { Edit, InfoFilled } from '@element-plus/icons-vue'
import { SAMPLE_TYPES, STORAGE_CONDITIONS } from '../../../data/sampleManagement.js'
import { formatSampleLocation } from '../../../utils/sampleLocation.js'

const props = defineProps({ projectNo: { type: String, default: '' }, available: { type: Boolean, default: false }, sites: { type: Array, default: () => [] }, subjectOptions: { type: Array, default: () => [] }, existingIds: { type: Array, default: () => [] } })
const emit = defineEmits(['close', 'submit'])
const openedProjectNo = props.projectNo
const { role } = useRoleManagement()
const openedRole = role.value
const canSubmit = computed(() => props.available && !!openedProjectNo && props.projectNo === openedProjectNo && role.value === openedRole)

const form = reactive({
  id: '', subjectNo: '', maskedName: '', visit: '筛选期 V1',
  type: '全血', volume: '4 mL', collectedAt: '', collectedBy: '', site: '',
  condition: '-80℃', location: '-80℃冰箱 A-01', box: '', position: '',
  purpose: 'PK 血药浓度检测', expiry: '', hgrc: '临床试验豁免采集许可'
})

const seq = String(Date.now()).slice(-4)
form.id = `SP-2026-${seq}`
form.subjectNo = ''
form.maskedName = ''
form.visit = '筛选期 V1'
form.type = '全血'
form.volume = '4 mL'
form.collectedAt = nowText()
form.collectedBy = ''
form.site = props.sites[0] || ''
form.condition = '-80℃'
form.location = '-80℃冰箱 A-01'
form.box = ''
form.position = ''
form.purpose = 'PK 血药浓度检测'
form.expiry = ''
form.hgrc = '临床试验豁免采集许可'
const { markBaseline } = useFormLeaveGuard(form, () => true, () => {})
markBaseline()
defineExpose({ markSaved: markBaseline })

function submit() {
  if (!canSubmit.value) return ElMessage.warning('项目或角色已变化，请重新打开录入页面')
  if (!form.id.trim()) return ElMessage.warning('请填写样本编号')
  if (props.existingIds.includes(form.id.trim())) return ElMessage.warning('样本编号已存在')
  if (!props.subjectOptions.includes(form.subjectNo.trim())) return ElMessage.warning('试验参与者编号不属于当前项目或无法唯一确认')
form.id = form.id.trim()
form.subjectNo = form.subjectNo.trim()
  if (!form.collectedAt.trim()) return ElMessage.warning('请填写采集时间')
  const record = {
    ...form,
    maskedName: form.maskedName.trim() || '—',
    status: '在库',
    processed: false, processedAt: '', processNote: '手工录入，待处理',
    dataSource: '手工录入',
    custody: [{ time: nowText(), action: '入库', operator: form.collectedBy.trim() || '未填写', place: formatSampleLocation(form), note: '[手工录入] 会话模拟登记' }]
  }
  emit('submit', { record, projectNo: openedProjectNo })
}
</script>

<template>
  <PageFrame kind="workspace" class="sample-entry-page">
    <PageHeader title="手工录入样本"><template #back><PageBackButton @click="emit('close')">返回样本台账</PageBackButton></template></PageHeader>
    <el-alert v-if="!canSubmit" title="当前项目或角色无法录入，草稿已保留" type="warning" :closable="false" />
    <div v-show="canSubmit">
    <el-alert type="info" :closable="false" show-icon class="me-note">
      <template #title>模拟手工录入 · 项目 {{ projectNo }}</template>
      <span>当前为前端会话模拟；录入后仅更新本次会话台账和模拟留痕，刷新后重置，不会同步 LIMS。默认合规状态仅为示例，未进行实际核验。</span>
    </el-alert>

    <el-form label-position="top" class="me-form">
      <div class="me-row">
        <el-form-item label="样本编号">
          <el-input v-model="form.id" />
        </el-form-item>
        <el-form-item label="试验参与者编号" required>
          <el-select v-model="form.subjectNo" filterable placeholder="选择当前项目参与者"><el-option v-for="number in subjectOptions" :key="number" :label="number" :value="number" /></el-select>
        </el-form-item>
        <el-form-item label="姓名（脱敏）">
          <el-input v-model="form.maskedName" placeholder="如：张**" />
        </el-form-item>
      </div>

      <div class="me-row">
        <el-form-item label="访视">
          <el-input v-model="form.visit" placeholder="如：筛选期 V1 / C1D1" />
        </el-form-item>
        <el-form-item label="样本类型">
          <el-select v-model="form.type">
            <el-option v-for="t in SAMPLE_TYPES" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="采集量">
          <el-input v-model="form.volume" placeholder="如：4 mL / 1 块" />
        </el-form-item>
      </div>

      <div class="me-row">
        <el-form-item label="采集时间" required>
          <el-input v-model="form.collectedAt" placeholder="2026-09-18 08:20" />
        </el-form-item>
        <el-form-item label="采集人">
          <el-input v-model="form.collectedBy" placeholder="如：示例受试者020(CRC)" />
        </el-form-item>
        <el-form-item label="采集机构">
          <el-select v-model="form.site" filterable allow-create>
            <el-option v-for="s in sites" :key="s" :label="s" :value="s" />
          </el-select>
        </el-form-item>
      </div>

      <div class="me-row">
        <el-form-item label="保存条件">
          <el-select v-model="form.condition">
            <el-option v-for="c in STORAGE_CONDITIONS" :key="c" :label="c" :value="c" />
          </el-select>
        </el-form-item>
        <el-form-item label="存储位置">
          <el-input v-model="form.location" placeholder="如：-80℃冰箱 A-01" />
        </el-form-item>
        <el-form-item label="盒号 / 孔位">
          <div class="me-box">
            <el-input v-model="form.box" placeholder="BOX-012" />
            <el-input v-model="form.position" placeholder="C5" />
          </div>
        </el-form-item>
      </div>

      <div class="me-row">
        <el-form-item label="用途">
          <el-input v-model="form.purpose" placeholder="如：PK 血药浓度检测" />
        </el-form-item>
        <el-form-item label="有效期至">
          <el-input v-model="form.expiry" placeholder="如：2029-09-18" />
        </el-form-item>
        <el-form-item label="数据来源">
          <el-input model-value="手工录入" disabled />
        </el-form-item>
      </div>
    </el-form>

    <div class="me-tip">
      <el-icon><InfoFilled /></el-icon>
      <span>录入须与采集记录一致；如需批量登记请使用「Excel 导入」。</span>
    </div>

    <footer class="me-footer">
      <el-button @click="emit('close')">取消</el-button>
      <el-button type="primary" :icon="Edit" @click="submit">录入并入库</el-button>
    </footer>
    </div>
  </PageFrame>
</template>

<style scoped>
.sample-entry-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.me-form { padding: 18px; background: #fff; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); }
.me-footer { display: flex; justify-content: flex-end; margin-top: 16px; }
.me-note { margin-bottom: 14px; }
.me-note span { font-size: 12px; line-height: 1.6; }
.me-row { display: flex; gap: 12px; }
.me-row .el-form-item { flex: 1; min-width: 0; }
.me-box { display: flex; gap: 8px; }
.me-tip { display: flex; gap: 8px; padding: 9px 12px; border-radius: 6px; background: #f7f7f8; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; }
.me-tip .el-icon { margin-top: 2px; color: #0066f2; }
@media (max-width: 767px) { .me-row { flex-wrap: wrap; } .me-row .el-form-item { flex: 1 1 100%; } }
</style>
