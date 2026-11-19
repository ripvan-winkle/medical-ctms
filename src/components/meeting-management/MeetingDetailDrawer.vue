<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { UploadFilled, Document } from '@element-plus/icons-vue'
import EngineApprovalPanel from '../common/EngineApprovalPanel.vue'
import { MEETING_STATUS_TAG, attendeeCount } from '../../data/meetingManagement.js'
import { dayText, nowText } from '../../utils/datetime.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { meetingActionMatches, meetingEditingMatches } from '../../utils/meetingActionContext.js'

/**
 * 会议详情抽屉
 *
 * 覆盖三件事（用户要求的最小闭环）：
 *   ① **记录会议情况** —— 会议纪要 / 会议情况文本；
 *   ② **上传会议记录** —— 拖拽 + 批量（会议纪要、签到表、照片等）；
 *   ③ **审批流** —— 嵌入 `CTMS_MeetingApproval` 引擎面板，审批结果回写业务状态。
 *
 * 状态口径：
 *   待审批 / 已批准 由审批流驱动（@processed）；
 *   已召开 / 已归档 是业务动作（开会、归档留痕）。
 */
const props = defineProps({
  meeting: { type: Object, default: null },
  available: { type: Boolean, default: true },
  editable: { type: Boolean, default: false }
})
const emit = defineEmits(['close', 'changed'])

const router = useRouter()
const approvalPanel = ref(null)
const { projectNo } = useWorkspaceProject()
const { role } = useRoleManagement()
let mounted = true
const openedContext = ref(null)
const editingAvailable = computed(() => meetingEditingMatches(openedContext.value, { meeting: props.meeting, projectNo: projectNo.value, role: role.value, available: props.available, editable: props.editable, mounted }))
const validateEditing = () => editingAvailable.value || '项目、角色或编辑权限已变化，请切回原上下文或重新打开会议'
function actionContext(meeting) {
  return { meeting, projectNo: projectNo.value, role: role.value, status: meeting.status, actualDate: meeting.actualDate || '' }
}
function currentAction(context) {
  return meetingActionMatches(context, { meeting: props.meeting, projectNo: projectNo.value, role: role.value, available: props.available, editable: props.editable, mounted })
}

const minutesDraft = ref('')
const actualDateDraft = ref('')
const minutesDirty = computed(() => minutesDraft.value !== (props.meeting?.minutes || ''))
const removeMeetingGuard = router.beforeEach(async (to, from) => {
  if (from.query.detail !== 'meeting') return true
  const leaving = to.path !== from.path || to.query.view !== from.query.view || to.query.detail !== from.query.detail || to.query.record !== from.query.record
  if (!leaving) return true
  if (approvalPanel.value?.submitting) { ElMessage.warning('审批正在处理，请稍候'); return false }
  if (!minutesDirty.value && !approvalPanel.value?.isDirty) return true
  try {
    await ElMessageBox.confirm('会议纪要或审批内容尚未保存，离开后修改将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '离开', cancelButtonText: '继续编辑', type: 'warning' })
    return true
  } catch { return false }
})
function warnBeforeUnload(event) {
  if (!minutesDirty.value && !approvalPanel.value?.isDirty && !approvalPanel.value?.submitting) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload))
onBeforeUnmount(() => { mounted = false; removeMeetingGuard(); window.removeEventListener('beforeunload', warnBeforeUnload) })

watch(() => props.meeting, (m) => {
  minutesDraft.value = m?.minutes || ''
  actualDateDraft.value = m?.actualDate || ''
  openedContext.value = m ? { meeting: m, projectNo: projectNo.value, role: role.value } : null
}, { immediate: true })

const canHold = computed(() => props.meeting?.status === '已批准')
const canArchive = computed(() => props.meeting?.status === '已召开')

/** 会议记录：把 el-upload 选中的文件登记到会议（只留元数据，auto-upload=false） */
function onRecordChange(file) {
  const m = props.meeting
  if (!m || !editingAvailable.value) return
  if (!m.records) m.records = []
  if (m.records.some(r => r.uid === file.uid)) return
  m.records.unshift({
    uid: file.uid,
    name: file.name,
    size: file.size || 0,
    uploadedAt: nowText(),
    by: '当前用户'
  })
  emit('changed')
  ElMessage.success(`已添加会议记录：${file.name}`)
}

function removeRecord(r) {
  const m = props.meeting
  if (!m || !editingAvailable.value) return
  m.records = (m.records || []).filter(x => x !== r)
  emit('changed')
}

function saveMinutes() {
  if (!props.meeting || !editingAvailable.value) return
  props.meeting.minutes = minutesDraft.value
  ElMessage.success('会议纪要已保存')
  emit('changed')
}

function markHeld() {
  const m = props.meeting
  if (!m || !editingAvailable.value || m.status !== '已批准') return
  const context = actionContext(m)
  ElMessageBox.confirm('确认会议已召开？确认后将记录实际召开日期。', '标记已召开', {
    type: 'info', confirmButtonText: '确认已召开', cancelButtonText: '取消', closeOnHashChange: false
  }).then(() => {
    if (!currentAction(context)) return ElMessage.warning('项目、角色或会议状态已变化，请重新检查')
    m.actualDate = actualDateDraft.value || dayText()
    m.status = '已召开'
    emit('changed')
    ElMessage.success('已标记为「已召开」，可继续上传会议记录并归档')
  }).catch(() => {})
}

function archiveMeeting() {
  const m = props.meeting
  if (!m || !editingAvailable.value || m.status !== '已召开') return
  const context = actionContext(m)
  ElMessageBox.confirm('归档后会议记录将留痕保存，确认归档？', '归档会议', {
    type: 'warning', confirmButtonText: '归档', cancelButtonText: '取消', closeOnHashChange: false
  }).then(() => {
    if (!currentAction(context)) return ElMessage.warning('项目、角色或会议状态已变化，请重新检查')
    m.status = '已归档'
    emit('changed')
    ElMessage.success('会议已归档')
  }).catch(() => {})
}

/**
 * 审批流结果回写业务状态
 * - 发起 ⇒ 待审批
 * - 退回 ⇒ 已退回
 * - 通过且流程结束（最后一个审批节点）⇒ 已批准
 * - 通过但流程仍在流转（如申请人提交节点）⇒ 待审批
 */
function onProcessed(e) {
  const m = props.meeting
  if (!m || !editingAvailable.value) return
  if (e.outcome === 'start') m.status = '待审批'
  else if (e.outcome === 'reject') m.status = '已退回'
  else if (e.outcome === 'approve') {
    if (e.instance?.state === 'COMPLETED') m.status = '已批准'
    else if (m.status === '草稿' || m.status === '已退回') m.status = '待审批'
  }
  emit('changed')
}
</script>

<template>
  <section class="meeting-detail-card">
    <template v-if="meeting">
      <el-alert v-if="!editingAvailable" title="项目或角色已变化，编辑已暂停；切回原上下文可继续填写" type="warning" :closable="false" show-icon />
      <!-- 头部 -->
      <div class="md-head">
        <div class="md-title">
          <strong>{{ meeting.title }}</strong>
          <span class="md-no">{{ meeting.meetingNo }}</span>
        </div>
        <div class="md-tags">
          <el-tag size="small" effect="plain">{{ meeting.type }}</el-tag>
          <el-tag size="small" type="info" effect="plain">{{ meeting.mode }}</el-tag>
          <el-tag size="small" :type="MEETING_STATUS_TAG[meeting.status] || 'info'">{{ meeting.status }}</el-tag>
        </div>
      </div>

      <!-- 基本信息 -->
      <el-descriptions :column="2" border size="small" class="md-desc">
        <el-descriptions-item label="所属项目">{{ meeting.projectName || meeting.projectNo || '—' }}</el-descriptions-item>
        <el-descriptions-item label="会议类型">{{ meeting.type }}</el-descriptions-item>
        <el-descriptions-item label="计划时间">{{ meeting.plannedDate || '—' }} {{ meeting.plannedTime || '' }}</el-descriptions-item>
        <el-descriptions-item label="实际召开">{{ meeting.actualDate || '—' }}</el-descriptions-item>
        <el-descriptions-item label="会议地点">{{ meeting.location || '—' }}</el-descriptions-item>
        <el-descriptions-item label="会议形式">{{ meeting.mode }}</el-descriptions-item>
        <el-descriptions-item label="主持人">{{ meeting.host || '—' }}</el-descriptions-item>
        <el-descriptions-item label="组织者">{{ meeting.organizer || '—' }}</el-descriptions-item>
        <el-descriptions-item label="参会人员" :span="2">
          {{ meeting.attendees || '—' }}<span v-if="attendeeCount(meeting)">（约 {{ attendeeCount(meeting) }} 人，按填写项估算）</span>
        </el-descriptions-item>
        <el-descriptions-item label="会议议题" :span="2">{{ meeting.agenda || '—' }}</el-descriptions-item>
      </el-descriptions>

      <!-- 会议记录（批量上传） -->
      <div class="md-section">
        <div class="md-section-head">
          <span class="md-section-title">会议记录</span>
          <span class="md-hint">支持一次选择多份（会议纪要、签到表、照片等）</span>
        </div>
        <el-upload
          drag
          multiple
          :auto-upload="false"
          :show-file-list="false"
          :disabled="!editingAvailable"
          :on-change="onRecordChange"
          class="md-upload"
        >
          <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
          <div class="el-upload__text">将文件拖到此处，或 <em>点击选择</em></div>
          <template #tip>
            <div class="el-upload__tip">上传后可在下方列表查看与移除（原型仅登记文件信息，不真实上传）</div>
          </template>
        </el-upload>
        <div v-if="meeting.records?.length" class="md-records">
          <div v-for="r in meeting.records" :key="r.uid || r.name" class="md-record">
            <el-icon><Document /></el-icon>
            <span class="md-record-name">{{ r.name }}</span>
            <span class="md-record-meta">{{ Math.max(1, Math.round((r.size || 0) / 1024)) }} KB · {{ r.uploadedAt }} · {{ r.by }}</span>
            <el-button link type="danger" size="small" :disabled="!editingAvailable" @click="removeRecord(r)">移除</el-button>
          </div>
        </div>
        <div v-else class="md-empty">暂无会议记录</div>
      </div>

      <el-alert v-if="!editable" title="当前角色仅可查看会议，不能修改或处理审批。" type="info" :closable="false" show-icon />

      <!-- 会议纪要 / 会议情况 -->
      <div class="md-section">
        <div class="md-section-head">
          <span class="md-section-title">会议纪要 / 会议情况</span>
        </div>
        <el-input
          v-model="minutesDraft"
          type="textarea"
          :rows="4"
          :disabled="!editingAvailable"
          placeholder="记录会议讨论要点、决议与后续行动项"
        />
        <div class="md-minutes-actions">
          <el-button size="small" type="primary" plain :disabled="!editingAvailable" @click="saveMinutes">保存纪要</el-button>
        </div>
      </div>

      <!-- 审批流 -->
      <div class="md-section">
        <div class="md-section-head">
          <span class="md-section-title">审批流</span>
        </div>
        <EngineApprovalPanel
          ref="approvalPanel"
          process-definition-key="CTMS_MeetingApproval"
          :business-key="meeting.meetingNo"
          :business-name="meeting.title"
          :record="meeting"
          :actionable="editingAvailable"
          :validate-action="validateEditing"
          :summary-fields="['meetingNo', 'type', 'plannedDate', 'host', 'status']"
          @processed="onProcessed"
        />
      </div>

      <!-- 业务动作 -->
      <div class="md-footer">
        <el-button v-if="canHold" type="primary" :disabled="!editingAvailable" @click="markHeld">标记已召开</el-button>
        <el-button v-if="canArchive" type="success" :disabled="!editingAvailable" @click="archiveMeeting">归档会议</el-button>
        <el-button @click="emit('close')">返回会议列表</el-button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.meeting-detail-card { min-width: 0; padding: 20px; background: #fff; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); }
@media (max-width: 767px) {
  .meeting-detail-card { padding: 12px; }
  .md-head, .md-tags, .md-section-head, .md-record, .md-footer { flex-wrap: wrap; }
  .md-record-meta { white-space: normal !important; }
  .md-desc :deep(tr) { display: grid; grid-template-columns: 88px minmax(0, 1fr); }
  .md-desc :deep(.el-descriptions__cell) { min-width: 0; overflow-wrap: anywhere; }
}

.md-head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
  padding-bottom: 14px; border-bottom: 1px solid #e6e6e7; margin-bottom: 14px;
}
.md-title { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.md-title strong { font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; }
.md-no { font-size: 12px; color: var(--ctms-text-2); }
.md-tags { display: flex; gap: 6px; flex-shrink: 0; }
.md-desc { margin-bottom: 6px; }

.md-section {
  margin-top: 18px; padding-top: 14px; border-top: 1px solid #f1f1f2;
}
.md-section-head {
  display: flex; align-items: baseline; gap: 10px; margin-bottom: 10px;
}
.md-section-title { font-size: 14px; font-weight: 600; color: #24242d; }
.md-hint { font-size: 12px; color: var(--ctms-text-2); }

.md-upload { width: 100%; }
.md-upload .el-upload__tip { color: var(--ctms-text-2); line-height: 1.6; }

.md-records { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.md-record {
  display: flex; align-items: center; gap: 8px; padding: 8px 10px;
  border-radius: 6px; background: #f7f7f8; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.md-record .el-icon { color: #0066f2; flex-shrink: 0; }
.md-record-name { color: #24242d; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.md-record-meta { color: var(--ctms-text-2); margin-left: auto; white-space: nowrap; }
.md-empty {
  margin-top: 10px; padding: 14px; text-align: center; color: #b4b7be; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
  border: 1px dashed #e6e6e7; border-radius: 6px;
}
.md-minutes-actions { margin-top: 8px; display: flex; justify-content: flex-end; }
.md-footer {
  margin-top: 20px; padding-top: 14px; border-top: 1px solid #f1f1f2;
  display: flex; justify-content: flex-end; gap: 10px;
}
</style>
