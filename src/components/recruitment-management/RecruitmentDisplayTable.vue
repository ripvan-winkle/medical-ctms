<script setup>
import PaginationScrollRegion from '../common/PaginationScrollRegion.vue'
import { computed, ref } from 'vue'
import { nowText as fmtNowText } from '../../utils/datetime.js'
import { ElMessage } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import RecruitmentCriteriaGroupDialog from './dialogs/RecruitmentCriteriaGroupDialog.vue'
import RecruitmentReviewDialog from './dialogs/RecruitmentReviewDialog.vue'
import RecruitmentSubmitPiDialog from './dialogs/RecruitmentSubmitPiDialog.vue'
import {
  hisPatients,
  initialCriteriaGroups,
  initialRecruitmentRows,
  recruitmentProjects
} from '../../data/recruitmentManagement.js'
import { useListPagination } from '../../composables/useListPagination.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { maskNo } from '../../utils/mask.js'
import { compareLab } from '../../data/recruitmentAi.js'

const { projectNo: workspaceProjectNo } = useWorkspaceProject()
const projectNo = computed(() => workspaceProjectNo.value || 'CTMS-2026-001')

const criteriaGroups = ref(initialCriteriaGroups.map(item => ({
  ...item,
  criteria: { ...(item.criteria || {}), sources: [...(item.criteria?.sources || [])] },
  sourceFile: item.sourceFile ? { ...item.sourceFile } : null
})))
const candidateRows = ref(initialRecruitmentRows.map(item => ({ ...item, matchReasons: [...(item.matchReasons || [])] })))
const criteriaGroupVisible = ref(false)
const detailVisible = ref(false)
const reviewVisible = ref(false)
const submitPiVisible = ref(false)
const activeCandidate = ref(null)
const editingGroup = ref(null)
const detailGroup = ref(null)
const listKeyword = ref('')
const listStatus = ref('')
const listSourceType = ref('')
const groupPatientKeyword = ref('')
const groupPatientSource = ref('')

function patientMatches(patient, criteria) {
  const conditions = []
  if (criteria.ageMin != null) conditions.push(compareLab(patient.age, '>=', criteria.ageMin))
  if (criteria.ageMax != null) conditions.push(compareLab(patient.age, '<=', criteria.ageMax))
  if (criteria.icd10) conditions.push(patient.icd10 ? String(patient.icd10).toLowerCase().startsWith(String(criteria.icd10).trim().toLowerCase()) : null)
  if (criteria.diagnosis) conditions.push(patient.diagnosis ? String(patient.diagnosis).toLowerCase().includes(String(criteria.diagnosis).trim().toLowerCase()) : null)
  if (criteria.labItem) conditions.push(compareLab(patient.labs?.[criteria.labItem], criteria.labOperator, criteria.labValue))
  if (criteria.medication) {
    const meds = Array.isArray(patient.medications) ? patient.medications : []
    const has = meds.some(item => typeof item === 'string' && item.toLowerCase().includes(String(criteria.medication).trim().toLowerCase()))
    conditions.push(!['NOT', 'INCLUDE'].includes(criteria.medicationRule) || (!has && !(Array.isArray(patient.medications) && patient.medicationsRecorded === true && meds.every(item => typeof item === 'string' && !!item.trim()))) ? null : criteria.medicationRule === 'NOT' ? !has : has)
  }
  if (criteria.sources?.length) conditions.push(patient.source ? criteria.sources.includes(patient.source) : null)
  if (!conditions.length) return true
  return criteria.logicMode === 'OR' ? conditions.some(v => v === true) : conditions.every(v => v === true)
}

function buildCriteriaSummary(criteria = {}) {
  const parts = []
  if (criteria.ageMin != null || criteria.ageMax != null) parts.push(`年龄 ${criteria.ageMin ?? '-'}~${criteria.ageMax ?? '-'} 岁`)
  if (criteria.icd10) parts.push(`ICD-10 ${criteria.icd10}`)
  if (criteria.diagnosis) parts.push(`诊断包含‌{criteria.diagnosis}”`)
  if (criteria.labItem && criteria.labValue != null) parts.push(`${criteria.labItem} ${criteria.labOperator} ${criteria.labValue}`)
  if (criteria.medication) parts.push(`${criteria.medicationRule === 'NOT' ? '排除' : '包含'}用药‌{criteria.medication}”`)
  return parts.join('：') || '未设置结构化筛选条件'
}

function groupMatchedPatients(group) {
  if (!group) return []
  return hisPatients.filter(patient => patientMatches(patient, group.criteria || {}))
}

function groupMatchedCount(group) {
  return groupMatchedPatients(group).length
}

function maskHospitalNo(value = '') {
  const text = String(value || '')
  if (text.length <= 6) return text
  return `${text.slice(0, 4)}****${text.slice(-3)}`
}

function patientMatchScore(patient, group) {
  const projectScore = patient.projectScores?.[group?.projectNo]
  if (projectScore != null) return projectScore
  const seed = String(patient.patientId || '').split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
  return 86 + (seed % 10)
}

function findCandidate(patientId, groupId) {
  return candidateRows.value.find(item => item.patientId === patientId && item.criteriaGroupId === groupId)
}


function buildCandidate(patient, group) {
  const existing = findCandidate(patient.patientId, group?.id)
  if (existing) return existing
  const project = recruitmentProjects.find(item => item.projectNo === group?.projectNo)
  const suffix = String(patient.patientId || '').replace(/\D/g, '').slice(-5).padStart(5, '0')
  const candidate = {
    candidateNo: `REC-${String(group?.id || '').replace('CRG-', '').slice(0, 8)}-${suffix}`,
    patientId: patient.patientId,
    maskedName: patient.maskedName,
    hospitalNo: maskHospitalNo(patient.hospitalNo),
    source: patient.source,
    age: patient.age,
    sex: patient.sex,
    projectNo: group?.projectNo || projectNo.value,
    projectName: project?.projectName || '',
    criteriaGroupId: group?.id || '',
    criteriaGroupName: group?.name || '',
    diagnosis: patient.diagnosis,
    icd10: patient.icd10,
    score: patientMatchScore(patient, group),
    matchSummary: '系统按当前纳排条件组实时匹配',
    status: '新匹配',
    reviewResult: '',
    reviewOpinion: '',
    reviewer: '',
    reviewedAt: '',
    addedAt: nowText(),
    pi: project?.pi || '',
    piSubmittedBy: '',
    piSubmittedAt: '',
    piSubmitRemark: '',
    matchReasons: [...(patient.matchReasons || [])]
  }
  candidateRows.value.push(candidate)
  return candidate
}

const currentGroups = computed(() => criteriaGroups.value
  .filter(item => item.projectNo === projectNo.value)
  .map(item => ({
    ...item,
    criteriaSummary: item.criteriaSummary || buildCriteriaSummary(item.criteria),
    matchedCount: groupMatchedCount(item)
  })))

const listRows = computed(() => {
  const key = listKeyword.value.trim().toLowerCase()
  return currentGroups.value.filter(item => {
    const matchKey = !key || [
      item.id,
      item.name,
      item.criteriaSummary,
      item.sourceType,
      item.sourceFile?.name,
      ...(item.criteria?.sources || [])
    ].some(v => String(v || '').toLowerCase().includes(key))
    return matchKey && (!listStatus.value || item.status === listStatus.value) && (!listSourceType.value || item.sourceType === listSourceType.value)
  })
})

const { currentPage, pageSize, pagedRows } = useListPagination(listRows)

const groupPatientRows = computed(() => {
  if (!detailGroup.value) return []
  const key = groupPatientKeyword.value.trim().toLowerCase()
  return groupMatchedPatients(detailGroup.value)
    .map(patient => {
      const candidate = findCandidate(patient.patientId, detailGroup.value?.id)
      return {
        ...patient,
        maskedHospitalNo: maskHospitalNo(patient.hospitalNo),
        score: candidate?.score ?? patientMatchScore(patient, detailGroup.value),
        status: candidate?.status || '新匹配',
        reviewResult: candidate?.reviewResult || '',
        reviewedAt: candidate?.reviewedAt || '',
        piSubmittedAt: candidate?.piSubmittedAt || '',
        pi: candidate?.pi || '',
        candidateNo: candidate?.candidateNo || ''
      }
    })
    .filter(patient => {
      const matchKey = !key || [
        patient.patientId,
        patient.maskedName,
        patient.maskedHospitalNo,
        patient.diagnosis,
        patient.icd10
      ].some(value => String(value || '').toLowerCase().includes(key))
      return matchKey && (!groupPatientSource.value || patient.source === groupPatientSource.value)
    })
    .sort((a, b) => b.score - a.score)
})

const {
  currentPage: groupPatientCurrentPage,
  pageSize: groupPatientPageSize,
  pagedRows: pagedGroupPatients
} = useListPagination(groupPatientRows)

/** 统一时间格式，见 utils/datetime.js —— 不要用 toLocaleString('zh-CN')，它产出斜杠且不补零 */
function nowText() { return fmtNowText() }

function openCreate() {
  editingGroup.value = null
  criteriaGroupVisible.value = true
}

function openEdit(row) {
  editingGroup.value = criteriaGroups.value.find(item => item.id === row.id) || row
  criteriaGroupVisible.value = true
}

function openDetail(row) {
  detailGroup.value = row
  groupPatientKeyword.value = ''
  groupPatientSource.value = ''
  groupPatientCurrentPage.value = 1
  detailVisible.value = true
}

function saveCriteriaGroup(payload) {
  const timestamp = nowText()
  if (payload.id) {
    const index = criteriaGroups.value.findIndex(item => item.id === payload.id)
    if (index >= 0) {
      const original = criteriaGroups.value[index]
      criteriaGroups.value[index] = {
        ...original,
        name: payload.name,
        sourceType: payload.sourceFile ? '文件解析' : '手动配置',
        sourceFile: payload.sourceFile ? { ...payload.sourceFile } : null,
        inclusionText: payload.inclusionText,
        exclusionText: payload.exclusionText,
        criteriaSummary: payload.criteriaSummary,
        criteria: { ...payload.criteria, projectNo: projectNo.value, sources: [...(payload.criteria.sources || [])] },
        updatedAt: timestamp
      }
      const count = groupMatchedCount(criteriaGroups.value[index])
      ElMessage.success(`条件组已更新，当前实时匹配${count} 名患者`)
    }
  } else {
    const id = `CRG-${String(Date.now()).slice(-11)}`
    const group = {
      id,
      name: payload.name,
      projectNo: projectNo.value,
      status: '实时监听',
      createdAt: timestamp,
      updatedAt: timestamp,
      sourceType: payload.sourceFile ? '文件解析' : '手动配置',
      sourceFile: payload.sourceFile ? { ...payload.sourceFile } : null,
      inclusionText: payload.inclusionText,
      exclusionText: payload.exclusionText,
      criteriaSummary: payload.criteriaSummary,
      criteria: { ...payload.criteria, projectNo: projectNo.value, sources: [...(payload.criteria.sources || [])] }
    }
    criteriaGroups.value.unshift(group)
    const count = groupMatchedCount(group)
    ElMessage.success(`条件组已保存并进入实时监听，当前匹配 ${count} 名患者`)
  }
  criteriaGroupVisible.value = false
  editingGroup.value = null
}

function toggleGroup(row) {
  const target = criteriaGroups.value.find(item => item.id === row.id)
  if (!target) return
  target.status = target.status === '实时监听' ?'已停用' : '实时监听'
  target.updatedAt = nowText()
  ElMessage.success(target.status === '实时监听' ?'条件组已启用实时监听' : '条件组已停用')
}

function openReview(patient) {
  if (!detailGroup.value) return
  const candidate = buildCandidate(patient, detailGroup.value)
  activeCandidate.value = { ...candidate, score: patientMatchScore(patient, detailGroup.value) }
  reviewVisible.value = true
}

function submitReview(payload) {
  if (!activeCandidate.value) return
  const target = candidateRows.value.find(item => item.candidateNo === activeCandidate.value.candidateNo)
  if (!target) return
  target.reviewResult = payload.result
  target.reviewOpinion = payload.opinion
  target.reviewer = '招募审核'
  target.reviewedAt = nowText()
  target.status = target.piSubmittedAt ? '已提交PI' : payload.result
  activeCandidate.value = { ...target }
  reviewVisible.value = false
  ElMessage.success(`${payload.result}，审核记录已保存`)
}

function openSubmitPi(patient) {
  if (!detailGroup.value) return
  const candidate = buildCandidate(patient, detailGroup.value)
  activeCandidate.value = { ...candidate, score: patientMatchScore(patient, detailGroup.value) }
  submitPiVisible.value = true
}

function submitToPi(payload) {
  if (!activeCandidate.value) return
  const target = candidateRows.value.find(item => item.candidateNo === activeCandidate.value.candidateNo)
  if (!target) return
  target.pi = payload.pi
  target.piSubmitRemark = payload.remark
  target.piSubmittedBy = '招募专员'
  target.piSubmittedAt = nowText()
  target.status = '已提交PI'
  activeCandidate.value = { ...target }
  submitPiVisible.value = false
  ElMessage.success(`已提交给 PI：{payload.pi}`)
}

function candidateStatusType(status) {
  if (status === '审核通过' || status === '已提交PI') return 'success'
  if (status === '审核驳回') return 'danger'
  if (status === '待审核') return 'warning'
  return 'info'
}

function currentProjectPi() {
  return recruitmentProjects.find(item => item.projectNo === projectNo.value)?.pi || ''
}

function statusType(status) {
  return status === '实时监听' ?'success' : 'info'
}

</script>

<template>
  <div class="recruitment-workbench">
    <div class="management-table-wrap recruitment-list-wrap recruitment-list-only">
      <div class="project-table-toolbar recruitment-list-toolbar">
        <div class="project-table-toolbar-left">
          <strong>纳排条件组</strong>
          <span>共{{ listRows.length }} 条</span>
        </div>
        <div class="project-table-toolbar-right">
          <el-button type="primary" :icon="Plus" @click="openCreate">新增纳排条件组</el-button>
          <el-input v-model="listKeyword" clearable placeholder="条件组名称/ 编号 / 条件" class="management-search" :prefix-icon="Search" />
          <el-select v-model="listSourceType" clearable placeholder="生成方式" class="management-select">
            <el-option label="手动配置" value="手动配置" />
            <el-option label="文件解析" value="文件解析" />
          </el-select>
          <el-select v-model="listStatus" clearable placeholder="状态" class="management-select">
            <el-option label="实时监听" value="实时监听" />
            <el-option label="已停用" value="已停用" />
          </el-select>
        </div>
      </div>

      <div class="list-table-scroll">
        <el-table data-ctms-table-id="8b8feee6-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table recruitment-table">
          <el-table-column type="index" label="序号" width="58" align="center" fixed="left" />
          <el-table-column prop="id" label="条件组编号" width="172" fixed="left" />
          <el-table-column prop="name" label="条件组名称" min-width="190" show-overflow-tooltip />
          <el-table-column prop="criteriaSummary" label="条件摘要" min-width="300" show-overflow-tooltip />
          <el-table-column label="数据来源" min-width="170" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.criteria?.sources?.join('　') || '-' }}</template>
          </el-table-column>
          <el-table-column prop="sourceType" label="生成方式" width="92" align="center">
            <template #default="scope"><el-tag effect="plain" size="small">{{ scope.row.sourceType }}</el-tag></template>
          </el-table-column>
          <el-table-column label="来源文件" min-width="175" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.sourceFile?.name || '-' }}</template>
          </el-table-column>
          <el-table-column prop="matchedCount" label="已知匹配人数" width="88" align="center">
            <template #default="scope"><strong>{{ scope.row.matchedCount }}</strong></template>
          </el-table-column>
          <el-table-column prop="updatedAt" label="更新时间" width="155" />
          <el-table-column prop="status" label="状态" width="96" fixed="right" align="center">
            <template #default="scope"><el-tag :type="statusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag></template>
          </el-table-column>
          <el-table-column label="操作" width="178" fixed="right">
            <template #default="scope">
              <el-button type="primary" text   size="small" @click="openDetail(scope.row)">查看</el-button>
              <el-button type="primary" text   size="small" @click="openEdit(scope.row)">编辑</el-button>
              <el-button type="primary" text   size="small" @click="toggleGroup(scope.row)">{{ scope.row.status === '实时监听' ?'停用' : '启用' }}</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <PaginationScrollRegion label="招募">
      <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="listRows.length"
          layout="total, sizes, prev, pager, next, jumper"
          small
          background
        />
    </PaginationScrollRegion>
    </div>

    <RecruitmentCriteriaGroupDialog
      v-model="criteriaGroupVisible"
      :project-no="projectNo"
      :group="editingGroup"
      @submit="saveCriteriaGroup"
    />

    <el-dialog
      v-model="detailVisible"
      :title="detailGroup ? `${detailGroup.name} - 潜在试验参与者` : '潜在试验参与者'"
      width="1180px"
      top="5vh"
      destroy-on-close
      class="criteria-group-patient-dialog"
    >
      <template v-if="detailGroup">
        <div class="criteria-group-patient-summary">
          <div>
            <strong>{{ detailGroup.name }}</strong>
            <span>{{ detailGroup.criteriaSummary || buildCriteriaSummary(detailGroup.criteria) }}</span>
          </div>
          <div class="criteria-group-patient-summary-right">
            <el-tag :type="statusType(detailGroup.status)" effect="plain" size="small">{{ detailGroup.status }}</el-tag>
            <b>共{{ groupPatientRows.length }} 人</b>
          </div>
        </div>

        <div class="criteria-group-patient-toolbar">
          <div class="criteria-group-patient-toolbar-left">潜在试验参与者列表</div>
          <div class="criteria-group-patient-toolbar-right">
            <el-input
              v-model="groupPatientKeyword"
              clearable
              placeholder="患者编受/ 姓名 / 住院受/ 诊断"
              :prefix-icon="Search"
            />
            <el-select v-model="groupPatientSource" clearable placeholder="患者来源">
              <el-option label="住院" value="住院" />
              <el-option label="门诊" value="门诊" />
              <el-option label="出院" value="出院" />
              <el-option label="检验检查" value="检验检查" />
              <el-option label="体检" value="体检" />
            </el-select>
          </div>
        </div>

        <div class="criteria-group-patient-table-wrap">
          <el-table data-ctms-table-id="8b8feee6-2"
            :data="pagedGroupPatients"
            border
            stripe
            height="100%"
            size="small"
            class="project-display-table criteria-group-patient-table"
            empty-text="当前条件组暂无匹配患者"
          >
            <el-table-column type="index" label="序号" width="58" align="center" />
            <el-table-column label="患者编号" width="126">
              <template #default="scope">{{ maskNo(scope.row.patientId) }}</template>
            </el-table-column>
            <el-table-column prop="maskedName" label="姓名" width="82" align="center" />
            <el-table-column prop="maskedHospitalNo" label="住院/门诊编号" width="132" />
            <el-table-column prop="source" label="来源" width="86" align="center" />
            <el-table-column label="年龄/性别" width="92" align="center">
              <template #default="scope">{{ scope.row.age }} / {{ scope.row.sex }}</template>
            </el-table-column>
            <el-table-column prop="diagnosis" label="主要诊断" min-width="170" show-overflow-tooltip />
            <el-table-column prop="icd10" label="ICD-10" width="100" />
            <el-table-column prop="score" label="匹配序" width="88" align="center">
              <template #default="scope"><strong>{{ scope.row.score }}%</strong></template>
            </el-table-column>
            <el-table-column prop="latestReport" label="最近数据时间" width="152" />
            <el-table-column label="审核结果" width="92" align="center">
              <template #default="scope">
                <el-tag :type="candidateStatusType(scope.row.reviewResult || '未审标')" effect="plain" size="small">{{ scope.row.reviewResult || '未审标' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="PI提交" width="92" align="center">
              <template #default="scope">
                <el-tag :type="scope.row.piSubmittedAt ? 'success' : 'info'" effect="plain" size="small">{{ scope.row.piSubmittedAt ? '已提交' : '未提交' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="132" fixed="right">
              <template #default="scope">
                <el-button type="primary" text   size="small" @click="openReview(scope.row)">审核</el-button>
                <el-button type="primary" text   size="small" @click="openSubmitPi(scope.row)">提交PI</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <PaginationScrollRegion class="criteria-group-patient-pagination" label="标准组患者">
          <el-pagination
            v-model:current-page="groupPatientCurrentPage"
            v-model:page-size="groupPatientPageSize"
            :page-sizes="[10, 20, 50]"
            :total="groupPatientRows.length"
            layout="total, sizes, prev, pager, next, jumper"
            small
            background
          />
        </PaginationScrollRegion>
      </template>
      <template #footer><el-button @click="detailVisible = false">关闭</el-button></template>
    </el-dialog>

    <RecruitmentReviewDialog
      v-model="reviewVisible"
      :candidate="activeCandidate"
      @submit="submitReview"
    />

    <RecruitmentSubmitPiDialog
      v-model="submitPiVisible"
      :candidate="activeCandidate"
      :default-pi="currentProjectPi()"
      @submit="submitToPi"
    />
  </div>
</template>
