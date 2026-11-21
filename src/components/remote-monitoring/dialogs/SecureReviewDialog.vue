<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Clock, Lock, View, CircleCheck, Warning } from '@element-plus/icons-vue'
import {
  secureDocuments,
  documentInVisitScope,
  documentsForScope,
  scopeContentNote,
  roleProfiles, checkRemoteVisitAccess, documentGrantedByAuthorization, DEMO_NOW
} from '../../../data/remoteMonitoring.js'

const props = defineProps({
  modelValue: Boolean,
  visit: { type: Object, default: () => ({}) },
  scope: { type: Object, default: () => ({}) },
  /** 当前模拟登录角色 —— 决定脱敏级别与水印（此前这里没有角色维度） */
  activeRole: { type: String, default: 'CRA' },
  authorization: { type: Object, default: null },
  canComplete: { type: Boolean, default: true }
})
const emit = defineEmits(['update:modelValue', 'accessed', 'scope-reviewed'])
const visible = computed({ get: () => props.modelValue, set: value => emit('update:modelValue', value) })
const folder = ref('全部')
const preview = ref(null)
const reviewedIds = ref(new Set())

/** 当前角色的权限档案（与平台共用同一份 roleProfiles，不另立口径） */
const profile = computed(() => roleProfiles[props.activeRole] || roleProfiles.CRA)

/**
 * 当前角色看到的脱敏级别。
 * 与 roleProfiles 的 subjectFolder 口径对齐：
 *  · 国家局监察员 → 非脱敏   · 质控管理员 → 可切脱敏 / 非脱敏
 *  · CRC → 原始（目录维护方）  · CRA → 强制脱敏
 */
const rawMode = ref(false)
const sensitivity = computed(() => {
  if (props.activeRole === '国家局监察员' && hasRawPermission.value) return '非脱敏'
  if (props.activeRole === '质控管理员') return rawMode.value && hasRawPermission.value ? '非脱敏' : '脱敏'
  if (props.activeRole === 'CRC') return '原文'
  return '脱敏'
})
const hasRawPermission = computed(() => (props.authorization?.scope || []).some(item => ['非脱敏病历', '全部就诊数据'].includes(item)))
const canToggleRaw = computed(() => props.activeRole === '质控管理员' && hasRawPermission.value)

/** 当前范围的内容边界提示（如「药品记录由药品管理维护」） */
const contentNote = computed(() => scopeContentNote(props.scope?.category))

// 归属判定统一走 documentInVisitScope：项目一致 + （中心一致 或 文件为项目级）。
// 原先这里直接比 siteNo，项目级文件（siteNo 为空）永远匹配不上。
// 🔴 此前点任何一项监查范围，打开的都是同一份全量清单 —— 范围只影响默认页签。
//    现在按 SCOPE_CONTENT 取该范围应展示的内容。
const access = computed(() => checkRemoteVisitAccess(props.visit, props.scope, props.activeRole, props.authorization))
const documents = computed(() => {
  if (!access.value.ok) return []
  const base = secureDocuments
    .filter(item => documentInVisitScope(item, props.visit))
    .filter(item => documentGrantedByAuthorization(item, props.authorization, props.activeRole))
    .filter(item => documentsForScope(props.scope?.category, [item]).length)
  return base
    .filter(item => folder.value === '全部' || item.folder === folder.value)
    // 脱敏级别按角色覆写，不再用数据里写死的那一份
    .map(item => ({ ...item, sensitivity: sensitivity.value, status: reviewedIds.value.has(item.id) ? '已审阅' : item.status }))
})

/** 水印文本 —— 与平台的文件预览水印同口径 */
const watermark = computed(() =>
  `${profile.value.user} · ${props.activeRole} · ${props.visit?.requestNo || 'PROJECT'} · 仅限核查`
)

const accessActive = computed(() => ['待执行', '执行中', '待跟进'].includes(props.visit?.status))

watch(() => props.modelValue, value => {
  if (!value) return
  folder.value = props.scope?.category === '研究者文件' ? '研究者文件' : '全部'
  preview.value = null
}, { immediate: true })

watch([() => props.activeRole, () => props.visit?.projectNo, () => props.visit?.visitNo, () => props.scope?.category, () => JSON.stringify(props.authorization), () => access.value.ok], () => {
  preview.value = null
  rawMode.value = false
  reviewedIds.value = new Set()
})
watch(folder, () => { preview.value = null })

function openPreview(row) {
  if (!access.value.ok || !accessActive.value || !documents.value.some(item => item.id === row.id)) {
    ElMessage.warning(access.value.reason || '当前 RMV 不在有效远程访问状态')
    return
  }
  preview.value = row
  reviewedIds.value = new Set([...reviewedIds.value, row.id])
  emit('accessed', row)
}

function finishScope() {
  if (!props.canComplete) return
  if (!access.value.ok) return ElMessage.warning(access.value.reason)
  let saved = false
  emit('scope-reviewed', result => { saved = result })
  if (!saved) return ElMessage.warning('审阅结果未保存，请检查当前访视与授权')
  ElMessage.success(`${props.scope?.category || '当前范围'} 已标记为审阅完成`)
  visible.value = false
}
</script>

<template>
  <section class="secure-review-page">
    <PageHeader title="远程安全阅览">
      <template #description>{{ visit.visitNo }} · {{ visit.siteNo }} {{ visit.siteName }}</template>
      <template #back><PageBackButton @click="visible=false">返回监查工作台</PageBackButton></template>
    </PageHeader>

    <div class="secure-access-banner">
      <el-icon><Warning /></el-icon>
      <div><b>只读访问 · 最小必要范围 · 全程留痕</b><span>页面为 Mock：实际接入时应由医院 eSource/EMR/eISF 安全阅览服务提供内容，CTMS 仅保存授权、阅览范围和审阅结果。</span></div>
      <el-tag :type="access.ok ? 'success' : 'danger'" effect="plain">{{ access.ok ? '授权有效（模拟）' : access.reason }}</el-tag>
    </div>

    <div class="secure-review-meta">
      <span>演示时间：<b>{{ DEMO_NOW }}</b></span><span>阅览角色：<b>{{ activeRole }} · {{ profile.user }}</b></span>
      <span>授权对象：<b>{{ visit.cra }}</b></span>
      <span>授权单：<b>{{ visit.requestNo || '—' }}</b></span>
      <span>有效期：<b>{{ visit.accessStart }} ~ {{ visit.accessEnd }}</b></span>
      <span>当前 Scope：<b>{{ scope.category || '综合审阅' }}</b></span>
      <span>权限：<b>Read-only / 禁止下载打印</b></span>
      <span>脱敏级别：<b>{{ sensitivity }}</b>
        <el-switch v-if="canToggleRaw" v-model="rawMode" size="small" inline-prompt active-text="原文" inactive-text="脱敏" />
      </span>
    </div>

    <div class="secure-role-banner">
      <el-icon><Lock /></el-icon>
      <div>
        <b>{{ activeRole }}：{{ profile.subjectFolder }}</b>
        <span>{{ profile.description }}水印：{{ watermark }}</span>
      </div>
    </div>

    <!-- 🔍 内容边界：当前范围只展示「该范围应核对」的文档，其余去对应模块看 -->
    <div v-if="contentNote" class="secure-scope-banner">
      <el-icon><Clock /></el-icon>
      <div><b>当前范围：{{ scope.category }}</b><span>{{ contentNote }}</span></div>
    </div>

    <div class="secure-review-layout">
      <div class="secure-document-list">
        <div class="secure-list-toolbar">
          <el-radio-group v-model="folder" size="small"><el-radio-button label="全部" value="全部" /><el-radio-button label="试验参与者文件" value="试验参与者文件" /><el-radio-button label="研究者文件" value="研究者文件" /></el-radio-group>
          <span>共 {{ documents.length }} 个可阅览对象</span>
        </div>
        <TableScrollRegion label="安全阅览对象">
        <el-table data-ctms-table-id="95aedab3-1" :data="documents" border size="small" class="project-display-table">
          <el-table-column prop="subject" label="试验参与者" width="92" fixed="left" />
          <el-table-column prop="document" label="文件/记录" width="190" fixed="left" show-overflow-tooltip />
          <el-table-column prop="type" label="类型" width="112" />
          <el-table-column prop="documentDate" label="日期" width="105" />
          <el-table-column prop="source" label="来源" width="125" />
          <el-table-column prop="sensitivity" label="保护" width="76" fixed="right"><template #default="scope"><el-tag size="small" effect="plain">{{ scope.row.sensitivity }}</el-tag></template></el-table-column>
          <el-table-column prop="status" label="审阅" width="84" fixed="right"><template #default="scope"><el-tag :type="scope.row.status === '已审阅' ? 'success' : 'info'" size="small" effect="plain">{{ scope.row.status }}</el-tag></template></el-table-column>
          <el-table-column label="操作" width="84" fixed="right"><template #default="scope"><el-button type="primary" text   :icon="View" @click="openPreview(scope.row)">阅览</el-button></template></el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>

      <div class="secure-preview-pane" :class="{ empty: !preview }">
        <template v-if="preview">
          <div class="watermark-layer">{{ visit.cra }} · {{ visit.visitNo }} · READ ONLY</div>
          <div class="preview-head"><div><b>{{ preview.document }}</b><span>{{ preview.subject }} · {{ preview.documentDate }} · {{ preview.source }}</span></div><el-tag type="success" effect="plain">只读</el-tag></div>
          <div class="mock-medical-sheet">
            <div class="mock-sheet-title">远程阅览内容（脱敏 Mock）</div>
            <div class="mock-sheet-row"><span>Subject ID</span><b>{{ preview.subject }}</b></div>
            <div class="mock-sheet-row"><span>Document Type</span><b>{{ preview.type }}</b></div>
            <div class="mock-sheet-row"><span>Document Date</span><b>{{ preview.documentDate }}</b></div>
            <div class="mock-sheet-row"><span>Source</span><b>{{ preview.source }}</b></div>
            <div class="mock-sheet-section">审阅摘要</div>
            <p>此处模拟医院安全阅览平台返回的只读内容。真实系统不应将可识别患者源文件复制保存到 CTMS。</p>
            <p>CRA 可基于授权范围完成 SDR/SDV，并将“已审阅 / Finding / 备注”回写 CTMS。</p>
          </div>
          <div class="preview-foot"><el-icon><CircleCheck /></el-icon> 本次打开已记录到 Access Audit Trail</div>
        </template>
        <template v-else>
          <el-icon><Lock /></el-icon><b>请选择左侧记录开始安全阅览</b><span>不提供下载、打印和本地副本入口</span>
        </template>
      </div>
    </div>

    <footer class="secure-review-actions"><el-button @click="visible=false">返回</el-button><el-button v-if="canComplete" type="primary" :disabled="!access.ok" @click="finishScope">完成当前 Scope</el-button></footer>
  </section>
</template>
