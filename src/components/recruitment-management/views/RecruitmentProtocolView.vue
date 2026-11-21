<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { nowText } from '../../../utils/datetime.js'
import {
  standaloneProtos as sharedProtos, persistProtos as persistSharedProtos, defaultProtoId
} from '../../../data/recruitmentProtocol.js'
import { Upload, EditPen, Plus, VideoPlay } from '@element-plus/icons-vue'
import { recruitmentProjects, initialCriteriaGroups } from '../../../data/recruitmentManagement.js'
import { PROTOCOL_FILES } from '../../../data/recruitmentCriteria.js'
import { useRoute, useRouter } from 'vue-router'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { recruitmentMenuRoles } from '../../../data/sidebarMenus.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { uniqueRecruitmentProtocol, recruitmentProtocolError } from '../../../utils/recruitmentProtocolDraft.js'
import RecruitDialog from '../dialogs/RecruitDialog.vue'
import { useRecruitmentAudit } from '../../../composables/useRecruitmentAudit.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'

const logAudit = useRecruitmentAudit()
const { role } = useRoleManagement()

/* 方案文件查看 */
const fileDialogVisible = ref(false)
const activeFile = ref(null)

function viewFile(file) {
  activeFile.value = file
  fileDialogVisible.value = true
  logAudit({
    operator: '钱某',
    role: role.value || 'PI',
    action: '查看方案文件',
    target: file.name,
    detail: `查看方案文件 · ${file.type} ${file.version}`
  })
}

const props = defineProps({
  projectNo: { type: String, default: 'CTMS-2026-001' },
  /**
   * 项目外模式（2026-10-26）：招募不绑定项目 ⇒ **没有现成方案**
   * 方案信息要手动维护或外部导入，不能拿某个项目的方案顶替 ✗
   */
  standalone: { type: Boolean, default: false }
})

/* ==========================================================================
 * 项目外方案信息：真正可录入 / 可导入（2026-10-27）
 *
 * 项目外招募不绑定项目 ⇒ 没有现成方案。原来这里只弹一句「Mock 提示」，
 * 等于功能是空的 ✗。现在落一份独立方案（localStorage 持久化），
 * 支持手工录入 + 上传文件带出草稿后人工核对（原型不做真实解析）。
 * ========================================================================== */
const OPERATOR = '钱某'
const standaloneProtos = sharedProtos
const persistProtos = persistSharedProtos

/** 当前正在看的方案（纳排标准也按它过滤） */
const activeProtoId = ref(defaultProtoId())
const activeProto = computed(() =>
  standaloneProtos.value.find(p => p.id === activeProtoId.value) || standaloneProtos.value[0] || null)

const route = useRoute(), router = useRouter()
const protoVisible = computed(() => route.query.detail === 'recruitment-protocol-edit')
const recordKey = computed(() => String(route.query.record || ''))
const allowed = computed(() => props.standalone && keepItem(role.value, 'recruitment', { key: 'protocol' }, recruitmentMenuRoles))
const sourceProto = computed(() => recordKey.value === 'new' ? null : uniqueRecruitmentProtocol(standaloneProtos.value, recordKey.value))
const editorAvailable = computed(() => allowed.value && (recordKey.value === 'new' || !!sourceProto.value))
const originalSnapshot = ref(''), pendingImportName = ref(''), draftRole = ref(null)
const draftAvailable = computed(() => editorAvailable.value && draftRole.value === role.value)
function closeProto() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

const EMPTY_PROTO = { protocolNo: '', title: '', indication: '', phase: '', planned: 100, inclusion: '', exclusion: '', fileName: '' }
const protoForm = reactive({ ...EMPTY_PROTO })

const { markBaseline } = useFormLeaveGuard(protoForm, () => protoVisible.value, () => {})
let initializedKey = ''
watch([protoVisible, recordKey, editorAvailable], ([open]) => {
  if (!open) { initializedKey = ''; pendingImportName.value = ''; draftRole.value = null; return }
  if (!editorAvailable.value || initializedKey === recordKey.value) return
  initializedKey = recordKey.value
  draftRole.value = role.value
  const source = sourceProto.value
  originalSnapshot.value = source ? JSON.stringify(source) : ''
  for (const key of Object.keys(EMPTY_PROTO)) protoForm[key] = source?.[key] ?? EMPTY_PROTO[key]
  markBaseline()
  if (pendingImportName.value) {
    protoForm.fileName = pendingImportName.value
    if (!protoForm.title) protoForm.title = pendingImportName.value.replace(/\.[^.]+$/, '')
    pendingImportName.value = ''
  }
}, { immediate: true })
function openManual() {
  if (!allowed.value || !activeProto.value) return
  router.push({ query: { ...route.query, detail: 'recruitment-protocol-edit', record: activeProto.value.id } })
}
function openNewProto() {
  if (!allowed.value) return
  router.push({ query: { ...route.query, detail: 'recruitment-protocol-edit', record: 'new' } })
}
function importProtocol() {
  if (!allowed.value) return
  const source = activeProto.value, snapshot = source ? JSON.stringify(source) : '', importRole = role.value
  const input = document.createElement('input')
  input.type = 'file'; input.accept = '.pdf,.doc,.docx'
  input.onchange = async () => {
    const file = input.files && input.files[0]
    if (!file) return
    if (!allowed.value || role.value !== importRole || (source && (uniqueRecruitmentProtocol(standaloneProtos.value, source.id) !== source || JSON.stringify(source) !== snapshot))) return ElMessage.warning('权限、角色或方案已变化，请重新选择')
    pendingImportName.value = file.name
    const failure = await router.push({ query: { ...route.query, detail: 'recruitment-protocol-edit', record: source?.id || 'new' } })
    if (failure) { pendingImportName.value = ''; return }
    ElMessage.info(`已选择「${file.name}」；原型不会解析或上传文件，请手动核对`)
  }
  input.click()
}
function saveProto() {
  const sourceId = recordKey.value === 'new' ? '' : recordKey.value
  const error = recruitmentProtocolError({ allowed: draftAvailable.value, rows: standaloneProtos.value, source: sourceProto.value, sourceId, snapshot: originalSnapshot.value, draft: protoForm })
  if (error) return ElMessage.warning(error)
  const data = { ...protoForm, protocolNo: protoForm.protocolNo.trim(), title: protoForm.title.trim(), updatedAt: nowText(), by: OPERATOR }
  if (sourceId) {
    const index = standaloneProtos.value.indexOf(sourceProto.value)
    standaloneProtos.value[index] = { ...sourceProto.value, ...data, id: sourceId }
    activeProtoId.value = sourceId
  } else {
    const base = 'p-' + Date.now(); let id = base, suffix = 1
    while (standaloneProtos.value.some(row => row.id === id)) id = `${base}-${suffix++}`
    standaloneProtos.value.push({ ...data, id }); activeProtoId.value = id
  }
  const persisted = persistProtos(); markBaseline(); closeProto()
  logAudit({ operator: OPERATOR, role: role.value || '医学部', action: '维护项目外招募方案', target: data.protocolNo, detail: `方案信息已保存：${data.title}（来源 ${data.fileName || '手工录入'}）` })
  if (persisted) ElMessage.success('方案信息已保存')
  else ElMessage.warning('方案仅保存在当前会话中，本地存储不可用')
}

/** 删除当前这套方案 */
function clearProto() {
  const cur = activeProto.value
  if (!cur || !allowed.value) return
  const snapshot = JSON.stringify(cur)
  ElMessageBox.confirm(`确认删除方案「${cur.protocolNo}」？该方案下的纳排标准需另行清理。`, '删除方案', { type: 'warning' })
    .then(() => {
      if (!allowed.value || uniqueRecruitmentProtocol(standaloneProtos.value, cur.id) !== cur || JSON.stringify(cur) !== snapshot) return ElMessage.warning('权限或方案已变化，请重新检查')
      standaloneProtos.value = standaloneProtos.value.filter(p => p.id !== cur.id)
      activeProtoId.value = standaloneProtos.value[0]?.id || ''
      if (persistProtos()) ElMessage.success('方案已删除')
      else ElMessage.warning('删除仅在当前会话生效，本地存储不可用')
    })
    .catch(() => {})
}

/** 该方案当前使用的纳排标准（同一方案只应有一套处于实时监听） */
const activeCriteriaOfProto = computed(() => {
  const no = activeProto.value?.protocolNo
  if (!no) return null
  const matches = initialCriteriaGroups.filter(g => g.projectNo === '' && g.protocolNo === no && g.status === '实时监听')
  return matches.length === 1 ? matches[0] : null
})

/* ==========================================================================
 * 执行招募：按方案标准模拟筛选院内患者（2026-10-27）
 *
 * 方案信息页原本是「静态档案」，看完方案就没下一步了。
 * 加这个按钮把「方案 → 筛选」串起来：按该方案当前启用的纳排标准跑一遍院内患者，
 * 生成候选列表，再跳去筛选工作台处理。
 * ========================================================================== */
const recruitVisible = ref(false)

/** 执行招募：打开共享弹窗（弹窗内部按方案标准模拟筛选） */
function runRecruit() {
  if (!activeProto.value) return ElMessage.warning('请先选择方案')
  if (!activeCriteriaOfProto.value) return ElMessage.warning('该方案尚未启用纳排标准，请先到「纳排标准维护」设为当前使用')
  recruitVisible.value = true
}
async function goScreening() {
  if (!keepItem(role.value, 'recruitment', { key: 'screening' }, recruitmentMenuRoles) || !activeProto.value) return ElMessage.warning('当前角色无权进入筛选工作台')
  const { detail, record, tab, mode, ...query } = route.query
  const failure = await router.push({ query: { ...query, view: 'screening', protocol: String(activeProto.value.id) } })
  if (!failure) recruitVisible.value = false
}

const standaloneRows = computed(() => {
  const p = activeProto.value
  if (!p) return []
  return [
    ['方案号', p.protocolNo],
    ['方案名称', p.title],
    ['适应症', p.indication || '—'],
    ['分期', p.phase || '—'],
    ['拟入组', `${p.planned} 例`],
    ['方案文件', p.fileName || '手工录入'],
    ['维护人 / 时间', `${p.by || '—'} · ${p.updatedAt || '—'}`]
  ]
})

const project = computed(() => recruitmentProjects.find(p => p.projectNo === props.projectNo) || null)
const groups = computed(() => initialCriteriaGroups.filter(g => g.projectNo === props.projectNo))

const infoRows = computed(() => [
  ['项目编号', project.value?.projectNo || '—'],
  ['项目名称', project.value?.projectName || '—'],
  ['适应症', project.value?.disease || '—'],
  ['主要研究者(PI)', project.value?.pi || '—'],
  ['在监条件组', groups.value.filter(g => g.status === '实时监听').length + ' 个'],
  ['条件组总数', groups.value.length + ' 个'],
  ...(props.projectNo === 'CTMS-2026-001' ? [['方案版本', 'V2.0（修订 A1）'], ['伦理批件', '2026-05-12 获批 · 2026-EC-0311']] : [])
])


</script>

<template>
  <!-- 项目外：不绑定项目 ⇒ 方案独立维护 -->
  <PageFrame v-if="standalone" v-show="!protoVisible" class="proto-standalone">
    <PageHeader title="方案维护" />
    <template v-if="activeProto">
      <!-- 项目外方案可以有多套：纳排标准是按某一套方案维护的，所以必须先能切方案 -->
      <div class="proto-head">
        <el-tabs v-model="activeProtoId" type="card" class="proto-tabs">
          <el-tab-pane v-for="p in standaloneProtos" :key="p.id" :name="p.id" :label="`${p.protocolNo} · ${p.indication || '—'}`" />
        </el-tabs>
        <div class="proto-head-ops">
          <el-button size="small" :icon="Plus" @click="openNewProto">新增方案</el-button>
        </div>
      </div>

      <div class="proto-card proto-standalone-card">
        <div class="proto-card-head">
          <div class="proto-head-main">
            <strong>{{ activeProto.title }}</strong>
            <span class="proto-head-sub">{{ activeProto.protocolNo }} · {{ activeProto.phase || '—' }} · 拟入组 {{ activeProto.planned }} 例</span>
          </div>
          <div class="proto-head-right">
            <el-tag type="success" effect="plain" size="small">已维护</el-tag>
            <el-button size="small" type="primary" :icon="VideoPlay" @click="runRecruit">执行招募</el-button>
            <el-button size="small" :icon="EditPen" @click="openManual">编辑</el-button>
            <el-button size="small" :icon="Upload" @click="importProtocol">重新导入</el-button>
            <el-button size="small" type="danger" plain @click="clearProto">删除</el-button>
          </div>
        </div>
        <div class="proto-body">
          <div class="proto-col">
            <div class="proto-col-title">方案基本信息</div>
            <div class="proto-kv">
              <template v-for="row in standaloneRows" :key="row[0]">
                <span class="k">{{ row[0] }}</span><span class="v">{{ row[1] }}</span>
              </template>
              <span class="k">当前纳排标准</span>
              <span class="v">
                <template v-if="activeCriteriaOfProto">
                  <el-tag type="success" effect="plain" size="small" style="margin-right:6px">使用中</el-tag>{{ activeCriteriaOfProto.name }}
                </template>
                <el-tag v-else type="warning" effect="plain" size="small">该方案尚未启用纳排标准</el-tag>
              </span>
            </div>
          </div>
          <div class="proto-col">
            <div class="proto-col-title">入组标准</div>
            <div class="proto-pre proto-criteria">{{ activeProto.inclusion || '—' }}</div>
            <div class="proto-col-title" style="margin-top:16px">排除标准</div>
            <div class="proto-pre proto-criteria">{{ activeProto.exclusion || '—' }}</div>
          </div>
        </div>
      </div>
    </template>

    <template v-else>
      <el-empty description="项目外招募尚未维护方案">
        <el-button type="primary" :icon="Upload" @click="importProtocol">导入方案文件</el-button>
        <el-button :icon="EditPen" @click="openNewProto">手动录入方案信息</el-button>
      </el-empty>
      <div class="proto-standalone-tip">
        项目外招募不绑定项目，方案信息需独立维护：可上传方案文件（PDF / Word，按文件名带出草稿后人工核对），
        或手工填写方案号、适应症、样本量、入排标准等关键信息。
      </div>
    </template>
  </PageFrame>

  <PageFrame v-else-if="project" class="proto-view">
    <PageHeader title="项目方案" />
    <div class="proto-grid">
      <div class="proto-card">
        <div class="proto-card-head"><strong>方案基本信息</strong>
          <el-tag type="info" effect="plain" size="small" class="proto-tag">项目资料</el-tag>
        </div>
        <div class="proto-card-body">
          <div class="proto-name">{{ project.projectName }}</div>
          <div class="proto-kv">
            <template v-for="row in infoRows" :key="row[0]">
              <span class="k">{{ row[0] }}</span><span class="v">{{ row[1] }}</span>
            </template>
          </div>
        </div>
      </div>


    </div>


    <el-alert title="现有中心汇总未标明项目归属，暂不展示项目入组进度与中心统计。" type="info" :closable="false" show-icon />
    <!-- 方案文件 -->
    <div v-if="projectNo === 'CTMS-2026-001'" class="proto-card">
      <div class="proto-card-head">
        <strong>方案文件</strong>
        <span>共 {{ PROTOCOL_FILES.length }} 个 · 现行 {{ PROTOCOL_FILES.filter(f => f.status === '现行').length }} 个</span>
      </div>
      <TableScrollRegion label="招募方案文件">
      <el-table data-ctms-table-id="2a91a785-2" :data="PROTOCOL_FILES" border stripe size="small" class="project-display-table">
        <el-table-column prop="name" label="文件名称" min-width="300" show-overflow-tooltip />
        <el-table-column prop="type" label="类型" width="120" align="center" />
        <el-table-column prop="version" label="版本" width="90" align="center" />
        <el-table-column prop="size" label="大小" width="90" align="right" />
        <el-table-column prop="pages" label="页数" width="80" align="right" />
        <el-table-column prop="uploadedAt" label="上传时间" width="120" />
        <el-table-column prop="uploadedBy" label="上传人" width="130" />
        <el-table-column label="状态" width="90" align="center">
          <template #default="scope">
            <el-tag :type="scope.row.status === '现行' ? 'success' : 'info'" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" align="center" fixed="right">
          <template #default="scope">
            <span class="proto-file-action-context">{{ scope.row.name }} · {{ scope.row.status }}</span>
            <el-button type="primary" text   size="small" :aria-label="`查看方案文件 ${scope.row.name}，${scope.row.status}`" @click="viewFile(scope.row)">查看</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    <!-- 文件查看弹窗 -->
    <el-dialog v-model="fileDialogVisible" :title="activeFile ? activeFile.name : '文件查看'" width="880px" top="6vh" destroy-on-close>
      <template v-if="activeFile">
        <div class="proto-file-meta">
          <el-tag effect="plain" size="small">{{ activeFile.type }}</el-tag>
          <el-tag effect="plain" size="small" type="info">{{ activeFile.version }}</el-tag>
          <span>{{ activeFile.size }} · {{ activeFile.pages }} 页 · {{ activeFile.uploadedBy }} 上传于 {{ activeFile.uploadedAt }}</span>
          <el-tag :type="activeFile.status === '现行' ? 'success' : 'info'" effect="plain" size="small" class="proto-file-status">{{ activeFile.status }}</el-tag>
        </div>
        <div class="proto-file-preview">
          <div class="proto-file-page">
            <div class="proto-file-page-no">第 1 页 / 共 {{ activeFile.pages }} 页</div>
            <h4>{{ project.projectName }}</h4>
            <p class="proto-file-h1">方案编号：{{ project.projectNo }}　版本：{{ activeFile.version }}</p>
            <p class="proto-file-h2">1. 研究背景</p>
            <p>本研究为多中心、开放、剂量递增与扩展的 I/IIa 期临床研究，评价试验药物在晚期实体瘤试验参与者中的安全性、耐受性和初步有效性。适应症：{{ project.disease }}。</p>
            <p class="proto-file-h2">2. 研究目的</p>
            <p>主要目的：评价试验药物的安全性与耐受性，确定最大耐受剂量（MTD）与推荐 II 期剂量（RP2D）。</p>
            <p class="proto-file-h2">3. 入排标准</p>
            <p>纳入标准：年龄 18~75 岁；组织学或细胞学确诊为晚期实体瘤；器官功能良好；至少一个可测量病灶……</p>
            <p>排除标准：既往或当前严重过敏症；首次给药前 4 周内接受重大手术或抗肿瘤治疗；妊娠期或哺乳期女性……</p>
            <p class="proto-file-h1" style="margin-top: 18px; color: #8a929a">
              （原型演示：此处为文件内容预览占位，真实系统应内嵌 PDF/DOCX 阅读器或提供下载）
            </p>
          </div>
        </div>
      </template>
      <template #footer>
        <el-button @click="fileDialogVisible = false">关闭</el-button>
        <el-button disabled>下载服务未连接</el-button>
      </template>
    </el-dialog>

  </PageFrame>
  <el-empty v-else description="当前项目暂无可确认的招募方案数据" />

    <!-- 执行招募（共享组件） -->
    <RecruitDialog
      v-model="recruitVisible"
      show-screening
      :protocol="activeProto"
      :criteria="activeCriteriaOfProto"
      @go-screening="goScreening"
    />

    <!-- 项目外方案：录入 / 导入核对 -->
    <PageFrame kind="workspace" v-if="protoVisible" class="recruitment-protocol-editor">
      <PageHeader :title="protoForm.fileName ? '核对方案信息' : '录入方案信息'"><template #back><PageBackButton @click="closeProto">返回方案信息</PageBackButton></template></PageHeader>
      <el-form v-if="draftAvailable" label-width="104px">
        <div class="proto-form-grid">
          <el-form-item label="方案号" required><el-input v-model="protoForm.protocolNo" :disabled="recordKey !== 'new'" placeholder="如 LP-2026-012" /></el-form-item>
          <el-form-item label="方案名称" required><el-input v-model="protoForm.title" placeholder="如 XX 治疗 YY 的随机对照研究" /></el-form-item>
          <el-form-item label="适应症"><el-input v-model="protoForm.indication" /></el-form-item>
          <el-form-item label="分期"><el-input v-model="protoForm.phase" placeholder="如 II 期" /></el-form-item>
          <el-form-item label="拟入组例数"><el-input-number v-model="protoForm.planned" :min="1" :max="9999" style="width:100%" /></el-form-item>
          <el-form-item label="方案文件"><el-input v-model="protoForm.fileName" placeholder="上传后自动带出" /></el-form-item>
        </div>
        <el-form-item label="入组标准"><el-input v-model="protoForm.inclusion" type="textarea" :rows="3" placeholder="每条一行" /></el-form-item>
        <el-form-item label="排除标准"><el-input v-model="protoForm.exclusion" type="textarea" :rows="3" placeholder="每条一行" /></el-form-item>
      </el-form>
      <div class="recruitment-protocol-actions"><el-button @click="closeProto">返回</el-button><el-button v-if="draftAvailable" type="primary" @click="saveProto">保存</el-button></div>
      <el-empty v-if="!draftAvailable" :description="editorAvailable && draftRole !== null ? '角色已变化，草稿已保留；切回原角色后可继续' : '方案不存在或当前入口无权访问'" />
    </PageFrame>
</template>

<style scoped>
.recruitment-protocol-editor { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.recruitment-protocol-actions { display: flex; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .proto-form-grid { grid-template-columns: 1fr !important; } }

.rc-stage { font-size: 13px; color: #24242d; margin-bottom: 10px; }
.rc-tip { margin-top: 12px; font-size: 12px; color: var(--ctms-text-2); line-height: 1.7; }
.rc-summary { font-size: 13px; color: #24242d; margin-bottom: 12px; }
.rc-summary b { color: #0065f2; }
.rc-disq { color: var(--ctms-text-2); font-size: 12px; }
.rc-ok { color: #2e7d32; }
.proto-standalone {
  display: flex; flex-direction: column;
  min-height: calc(100vh - 150px);
}
.proto-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.proto-tabs { flex: 1; min-width: 0; }
.proto-tabs :deep(.el-tabs__header) { margin-bottom: 0; }
.proto-head-ops { flex: none; padding-bottom: 2px; }
.proto-standalone-card { width: 100%; flex: 1; display: flex; flex-direction: column; }
.proto-card-head {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  padding: 12px 16px; border-bottom: 1px solid #e6e6e7;
}
.proto-head-main strong { font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; }
.proto-head-sub { display: block; margin-top: 4px; font-size: 12px; color: var(--ctms-text-2); }
.proto-head-right { display: flex; align-items: center; gap: 8px; flex: none; }
.proto-body {
  flex: 1;
  display: grid; grid-template-columns: minmax(300px, 400px) 1fr;
  gap: 24px; padding: 16px;
}
.proto-col { min-width: 0; }
.proto-col-title {
  font-size: var(--ctms-fs-body);
  line-height: var(--ctms-lh-body); font-weight: 600; color: #3c4450;
  margin-bottom: 8px; padding-left: 8px; border-left: 3px solid #0065f2;
}
.proto-criteria { padding: 10px 12px; border-radius: 6px; background: #f7f8fa; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #3c4450; }
.proto-standalone-ops { display: flex; gap: 8px; margin-top: 14px; }
.proto-pre { white-space: pre-wrap; }
.proto-form-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 14px; }
.proto-standalone-tip {
  max-width: 560px; margin: 0 auto; padding: 12px 14px; border-radius: 6px;
  background: #f7f7f8; color: #50505b; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.proto-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.proto-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.proto-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.proto-card-head {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 13px; border-bottom: 1px solid #e6e6e7;
}
.proto-card-head strong { font-size: 13px; color: #24242d; }
.proto-card-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.proto-tag { margin-left: auto; }
.proto-card-body { padding: 13px; }
.proto-name { font-size: 14px; font-weight: 600; color: #24242d; line-height: 1.6; margin-bottom: 12px; }
.proto-kv { display: grid; grid-template-columns: 104px minmax(0, 1fr); gap: 8px 12px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.proto-kv .k { color: var(--ctms-text-2); }
.proto-kv .v { color: #24242d; overflow-wrap: anywhere; }
.proto-file-action-context { display: none; }
.proto-progress-value { display: flex; align-items: baseline; gap: 8px; margin-bottom: 8px; }
.proto-progress-value b { font-size: 30px; color: #24242d; line-height: 1; }
.proto-progress-value span { font-size: 12px; color: var(--ctms-text-2); }
.proto-mini { display: flex; flex-direction: column; gap: 7px; margin-top: 14px; }
.proto-mini-item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 10px; border: 1px solid #e6e6e7; border-radius: 6px; font-size: 12px;
}
.proto-mini-item span { color: #50505b; }
.proto-mini-item b { color: #24242d; font-weight: 600; }
.proto-note {
  display: flex; gap: 8px; margin-top: 12px; padding: 10px 12px;
  border-radius: 6px; background: rgba(124, 92, 240, 0.07); color: #4a3f7a;
  font-size: 12px; line-height: 1.65;
}
.proto-note .el-icon { margin-top: 3px; color: #7c5cf0; }

.proto-file-meta { display: flex; align-items: center; gap: 9px; padding-bottom: 12px; border-bottom: 1px solid #e6e6e7; font-size: 12px; color: var(--ctms-text-2); }
.proto-file-status { margin-left: auto; }
.proto-file-preview { margin-top: 14px; max-height: 52vh; overflow: auto; background: #f4f6fa; border: 1px solid #e6e6e7; border-radius: 6px; padding: 16px; }
.proto-file-page { background: #fff; border-radius: 4px; padding: 26px 32px; box-shadow: 0 2px 10px -6px rgba(15, 23, 42, 0.3); font-size: 13px; color: #24242d; line-height: 1.9; }
.proto-file-page-no { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #a0a8b4; text-align: right; margin-bottom: 14px; }
.proto-file-page h4 { font-size: var(--ctms-fs-section-title); line-height: 24px; margin: 0 0 8px; }
.proto-file-h1 { font-size: 12px; color: #50505b; }
.proto-file-h2 { font-weight: 600; margin: 14px 0 4px; }
@media (max-width: 1024px) {
  .proto-body { grid-template-columns: minmax(0, 1fr); }
  .proto-head, .proto-standalone-card > .proto-card-head { flex-wrap: wrap; }
  .proto-head-right { flex: 1 1 100%; flex-wrap: wrap; }
}
@media (max-width: 767px) {
  .proto-file-action-context { display: block; color: var(--ctms-text-2); font-size: 12px; line-height: 1.4; white-space: normal; overflow-wrap: anywhere; }
  .proto-file-meta { flex-wrap: wrap; }
  .proto-file-page { padding: 16px; }
}
</style>
