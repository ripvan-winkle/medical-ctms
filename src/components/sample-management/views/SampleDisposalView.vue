<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, toRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { nowText } from '../../../utils/datetime.js'
import { ElMessage } from 'element-plus'
import { Delete, RefreshLeft, InfoFilled } from '@element-plus/icons-vue'
import { sampleStore, sampleDisposalCandidates } from '../../../data/sampleStore.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useSampleWorkspace } from '../../../composables/useSampleWorkspace.js'
import { sampleBelongsToProject, sampleDisposalWitnesses, sampleDisposalContextError } from '../../../utils/sampleScope.js'
import { logAudit } from '../../../data/recruitmentAudit.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'

const { role } = useRoleManagement()

const props = defineProps({ allowed: { type: Boolean, default: true } })
const { projectNo, subjects, validScope, records } = useSampleWorkspace(toRef(props, 'allowed'))
const canEditDisposal = computed(() => validScope.value && (defaultRolePermissionKeys[role.value] || []).includes('sample.disposal.edit'))
const route = useRoute(), router = useRouter()
const disposed = computed(() => records.value.filter(s => ['已销毁', '已返还'].includes(s.status)))

/** 待处置候选：筛选失败 / 撤回同意 / 超期 */
const pending = sampleDisposalCandidates

const scopedPending = computed(() => validScope.value ? pending.value.filter(row => sampleBelongsToProject(row, subjects.value, projectNo.value)) : [])
const disposalOpen = computed(() => route.query.detail === 'sample-dispose')
const current = computed(() => {
  const id = route.query.record
  if (id == null || Array.isArray(id) || String(id) === '') return null
  const matches = pending.value.filter(row => String(row.id) === String(id))
  return matches.length === 1 && scopedPending.value.includes(matches[0]) ? matches[0] : null
})
let disposalContext = null
let disposalRoute = ''
const form = reactive({ way: '销毁', witness: '', witness2: '', remark: '' })
const { markBaseline } = useFormLeaveGuard(form, () => disposalOpen.value, () => {})
const canDispose = computed(() => disposalOpen.value && !sampleDisposalContextError({ row: current.value, pending: pending.value, samples: sampleStore.value, subjects: subjects.value, projectNo: projectNo.value, openedProjectNo: disposalContext?.projectNo, role: role.value, openedRole: disposalContext?.role, snapshot: disposalContext?.snapshot, allowed: canEditDisposal.value }))
watch([disposalOpen, () => route.fullPath, current, canEditDisposal], ([open, path, row]) => {
  if (!open) { disposalContext = null; disposalRoute = ''; return }
  if (disposalRoute !== path) { disposalContext = null; disposalRoute = path }
  if (!disposalContext && row && canEditDisposal.value) {
    disposalContext = { projectNo: projectNo.value, role: role.value, snapshot: JSON.stringify(row) }
    Object.assign(form, { way: row.suggestion, witness: '', witness2: '', remark: '' })
    markBaseline()
  }
}, { immediate: true, flush: 'sync' })
function closeDispose() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

function openDispose(row) {
  if (!canEditDisposal.value || !scopedPending.value.includes(row) || pending.value.filter(item => String(item.id) === String(row.id)).length !== 1) return ElMessage.warning('处置候选不存在或编号不唯一')
  router.push({ query: { ...route.query, detail: 'sample-dispose', record: String(row.id) } })
}

function submitDispose() {
  const names = sampleDisposalWitnesses(form.way, form.witness, form.witness2)
  if (!names) return ElMessage.warning(form.way === '销毁' ? '销毁须填写两位不同的见证人' : '返还须填写见证人')
  const witnesses = names.join('、')
  const row = current.value
  const error = sampleDisposalContextError({ row, pending: pending.value, samples: sampleStore.value, subjects: subjects.value, projectNo: projectNo.value, openedProjectNo: disposalContext?.projectNo, role: role.value, openedRole: disposalContext?.role, snapshot: disposalContext?.snapshot, allowed: canEditDisposal.value })
  if (error) return ElMessage.warning(error)
  // 从待处置列表移除，写入同一份会话台账。
  pending.value = pending.value.filter(p => p !== row)
  sampleStore.value.unshift({
    id: row.id, subjectNo: row.subjectNo, maskedName: row.maskedName, visit: '—', type: row.type, volume: '—',
    collectedAt: '—', collectedBy: '—', site: '—', status: form.way === '销毁' ? '已销毁' : '已返还',
    condition: '—', location: '—', box: '—', position: '—', processed: false, processedAt: '', processNote: row.reason,
    purpose: '（已终止）', expiry: '—', hgrc: row.basis,
    custody: [{ time: nowText(), action: form.way, operator: currentAccount || '未知账号', place: form.way === '销毁' ? '医疗废物处置' : '试验参与者所属医院', note: `${row.reason}；见证人 ${witnesses}${form.remark ? '；' + form.remark : ''}` }]
  })
  logAudit({
    operator: currentAccount || '未知账号',
    role: role.value || '当前角色',
    action: form.way === '销毁' ? '样本销毁' : '样本返还',
    target: `${row.id} / ${row.subjectNo}`,
    detail: `${row.reason} · 见证人 ${witnesses}${form.remark ? ' · ' + form.remark : ''}`
  }, projectNo.value)
  markBaseline()
  closeDispose()
  ElMessage.success(`已记录模拟${form.way}（见证人：${witnesses}），仅在当前会话有效`)
}
</script>

<template>
  <PageFrame v-show="!disposalOpen" class="sd-view">
    <PageHeader title="样本处置" />
    <el-alert :type="validScope ? 'info' : 'warning'" :title="validScope ? '仅显示可唯一归属当前项目的记录；处置数据为前端模拟，刷新后重置。' : '当前项目不存在、编号不唯一或无权查看样本处置。'" :closable="false" show-icon />
    <template v-if="validScope">
    <div class="sd-note">
      <el-icon><InfoFilled /></el-icon>
      <div>
        <b>剩余样本处置</b>：筛选失败、撤回知情同意、超保存期的样本须按方案与法规处置。
        处置属科技部/省级科技行政部门<b>监督检查事项</b>（《细则》第五十六条），
        销毁须<b>两人见证</b>并留痕；撤回同意后不得继续使用（《细则》第九条）。
      </div>
    </div>

    <div class="sd-card">
      <div class="sd-card-head"><strong>待处置样本</strong><span>{{ scopedPending.length }} 管</span></div>
      <TableScrollRegion label="待处置样本表">
        <el-table data-ctms-table-id="8849f86d-1" :data="scopedPending" border stripe size="small" class="project-display-table" empty-text="暂无待处置样本">
        <el-table-column prop="id" label="样本编号" width="140" fixed="left" />
        <el-table-column prop="subjectNo" label="试验参与者" width="110" />
        <el-table-column prop="type" label="类型" width="100" />
        <el-table-column prop="reason" label="处置原因" min-width="180" show-overflow-tooltip />
        <el-table-column prop="basis" label="处置依据" min-width="280" show-overflow-tooltip />
        <el-table-column prop="expiry" label="有效期至" width="120" fixed="right" />
        <el-table-column label="建议方式" width="100" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="scope.row.suggestion === '销毁' ? 'danger' : 'warning'" effect="plain" size="small">{{ scope.row.suggestion }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="110" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" text v-if="canEditDisposal"   size="small" :aria-label="`处置样本 ${scope.row.id}`" :icon="scope.row.suggestion === '销毁' ? Delete : RefreshLeft" @click="openDispose(scope.row)">处置</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    <div class="sd-card">
      <div class="sd-card-head"><strong>已处置记录</strong><span>{{ disposed.length }} 管</span></div>
      <TableScrollRegion label="已处置记录表">
        <el-table data-ctms-table-id="8849f86d-2" :data="disposed" border stripe size="small" class="project-display-table">
        <el-table-column prop="id" label="样本编号" width="170" fixed="left" />
        <el-table-column prop="subjectNo" label="试验参与者" width="110" />
        <el-table-column prop="type" label="类型" width="100" />
        <el-table-column label="处置方式" width="100" align="center">
          <template #default="scope">
            <el-tag :type="scope.row.status === '已销毁' ? 'danger' : 'warning'" effect="plain" size="small">{{ scope.row.status === '已销毁' ? '销毁' : '返还' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="processNote" label="原因 / 说明" min-width="260" show-overflow-tooltip />
        <el-table-column label="处置留痕" width="300" fixed="right">
          <template #default="scope">
            <div v-for="(c, i) in scope.row.custody.filter(x => x.action === '销毁' || x.action === '返还')" :key="i" class="sd-custody">
              {{ c.time }} · {{ c.operator }} · {{ c.place }}<div class="sd-custody-note">{{ c.note }}</div>
            </div>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    </template>
  </PageFrame>
    <PageFrame kind="workspace" v-if="disposalOpen" class="sample-disposal-page">
      <PageHeader title="样本处置"><template #back><PageBackButton @click="closeDispose">返回样本处置</PageBackButton></template></PageHeader>
      <el-alert v-if="!canDispose" :title="disposalContext ? '项目、角色或样本状态已变化，草稿已保留；请恢复原上下文或返回重新打开。' : '样本不存在、状态已变化或当前项目与角色无法处置'" type="warning" :closable="false" />
      <el-alert v-else title="当前为前端模拟记录，不会实际销毁或返还样本；刷新后重置。" type="info" :closable="false" show-icon />
      <el-form v-if="canDispose" label-position="top">
        <el-form-item label="样本编号"><el-input :model-value="current.id" disabled /></el-form-item>
        <el-form-item label="处置原因"><el-input :model-value="current.reason" disabled /></el-form-item>
        <el-form-item label="处置依据"><el-input :model-value="current.basis" type="textarea" :rows="2" disabled /></el-form-item>
        <el-form-item label="处置方式">
          <el-radio-group v-model="form.way">
            <el-radio value="销毁">销毁</el-radio>
            <el-radio value="返还">返还</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="见证人" required>
          <el-input v-model="form.witness" placeholder="如：王某（质量保证）" />
        </el-form-item>
        <el-form-item v-if="form.way === '销毁'" label="第二见证人" required><el-input v-model="form.witness2" placeholder="请输入另一位见证人" /></el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="如：医疗废物交接单编号" />
        </el-form-item>
      </el-form>
      <footer class="sample-disposal-actions"><el-button @click="closeDispose">取消</el-button><el-button type="primary" :disabled="!canDispose" @click="submitDispose">确认处置并留痕</el-button></footer>
    </PageFrame>
</template>

<style scoped>
.sd-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.sample-disposal-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.sample-disposal-actions { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 767px) {
  .sd-view :deep(.el-table__cell.el-table-fixed-column--left),
  .sd-view :deep(.el-table__cell.el-table-fixed-column--right) { position: static !important; }
}
.sd-note { display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px; background: #fbf4e2; border: 1px solid #f0e3bd; color: #8a6a00; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.sd-note .el-icon { margin-top: 3px; }
.sd-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.sd-card-head { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; }
.sd-card-head strong { font-size: 13px; color: #24242d; }
.sd-card-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: auto; }
.sd-custody { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; }
.sd-custody-note { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 2px; }
</style>
