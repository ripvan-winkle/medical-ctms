<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, toRef } from 'vue'
import { ElMessage } from 'element-plus'
import { DocumentChecked, Warning, InfoFilled, Calendar } from '@element-plus/icons-vue'
import { annualReportItems } from '../../../data/sampleManagement.js'
import { sampleProjectData } from '../../../data/sampleProjectStore.js'
import { useSampleWorkspace } from '../../../composables/useSampleWorkspace.js'
import { logAudit } from '../../../data/recruitmentAudit.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'

const props = defineProps({ allowed: { type: Boolean, default: true } })
const { validScope, projectNo } = useSampleWorkspace(toRef(props, 'allowed'))
const { role } = useRoleManagement()
const canEditCompliance = computed(() => validScope.value && (defaultRolePermissionKeys[role.value] || []).includes('sample.compliance.edit'))
const projectData = computed(() => validScope.value ? sampleProjectData(projectNo.value) : null)
const complianceItems = computed(() => projectData.value?.compliance || [])
const annualReports = computed(() => projectData.value?.annualReports || [])
const statusFilter = ref('')
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'sample-compliance'])), { statusFilter })

const rows = computed(() => complianceItems.value.filter(c => !statusFilter.value || c.status === statusFilter.value))
const statuses = computed(() => [...new Set(complianceItems.value.map(c => c.status))])

const summary = computed(() => ({
  total: complianceItems.value.length,
  done: complianceItems.value.filter(c => ['已通过', '已完成', '无需申请', '未触发', '不适用'].includes(c.status)).length,
  todo: complianceItems.value.filter(c => ['待核实', '待备案', '需申请', '需评估', '待办', '关注', '进行中'].includes(c.status)).length
}))

function statusType(s) {
  if (['已通过', '已完成', '无需申请', '未触发', '不适用'].includes(s)) return 'success'
  if (['待核实', '待备案', '需申请', '需评估', '待办'].includes(s)) return 'warning'
  if (s === '关注') return 'danger'
  return 'info'
}
function updateStatus(row, next) {
  if (!canEditCompliance.value || !complianceItems.value.includes(row)) return
  row.status = next
  logAudit({ operator: currentAccount || '未知账号', role: role.value || '当前角色', action: '合规状态更新', target: row.title, detail: `${row.basis} · 状态更新为「${next}」` }, projectNo.value)
  ElMessage.success(`已更新：${row.title} → ${next}`)
}

/* ---------- 保藏单位年度报告（细则 第三十条） ----------
 * ⚠️ 仅取得**保藏行政许可**的单位需提交；方案约定的临时存储不适用。
 *    数据本就在 sampleManagement.js 里，此前没有任何入口展示 —— 这里补上。
 */
const showReportItems = ref(false)

const reportSummary = computed(() => ({
  total: annualReports.value.length,
  submitted: annualReports.value.filter(r => r.status === '已提交').length,
  pending: annualReports.value.filter(r => r.status !== '已提交').length
}))

const reportStatusType = s => (s === '已提交' ? 'success' : s === '待生成' ? 'warning' : 'info')

/** 该年度报告的提交截止日是否临近（90 天内） */
const dueSoon = r => r.status !== '已提交' && r.due && r.due <= '2027-04-30'

function submitReport(row) {
  if (!canEditCompliance.value || !annualReports.value.includes(row)) return
  if (row.status === '已提交') return ElMessage.warning(`${row.year} 年度报告已提交，无需重复提交`)
  row.status = '已提交'
  row.submittedAt = new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')
  row.by = currentAccount || '未知账号'
  logAudit({
    operator: currentAccount || '未知账号',
    role: role.value || '当前角色',
    action: '年度报告提交',
    target: `${row.year} 年度保藏单位年度报告`,
    detail: `模拟标记提交 · 细则 第三十条 · 记录日期 ${row.submittedAt}；${row.note || ''}`
  }, projectNo.value)
  ElMessage.success(`${row.year} 年度报告已模拟标记，未向外部系统提交`)
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ statusFilter })
</script>

<template>
  <PageFrame class="scomp-view">
    <PageHeader title="样本合规" />
    <el-alert v-if="!validScope" title="当前项目不存在、编号不唯一或无权查看合规清单。" type="warning" :closable="false" show-icon />
    <template v-else>
    <el-alert title="以下项目清单由旧版模拟模板生成，初始状态均为待核实；不作为合规结论或法规依据，刷新后重置。" type="info" :closable="false" show-icon />
    <el-alert v-if="!canEditCompliance" title="当前角色仅可查看合规记录，不能修改状态。" type="info" :closable="false" show-icon />
    <div class="scomp-kpis">
      <div class="scomp-kpi"><span>合规检查项</span><b>{{ summary.total }}<em>项</em></b></div>
      <div class="scomp-kpi ok"><span>已满足 / 不适用</span><b>{{ summary.done }}<em>项</em></b></div>
      <div class="scomp-kpi warn"><span>待办 / 需关注</span><b>{{ summary.todo }}<em>项</em></b></div>
    </div>

    <div class="scomp-note">
      <el-icon><DocumentChecked /></el-icon>
      <div>
        <b>法规依据</b>：《中华人民共和国人类遗传资源管理条例实施细则》（科学技术部令第 21 号，<b>2023-07-01 施行</b>）
        及《生物安全法》《药物临床试验质量管理规范》。以下检查项逐条标注条款依据，供稽查与监督检查追溯。
      </div>
    </div>

    <div class="scomp-card">
      <div class="scomp-toolbar ctms-filter-strip">
        <el-icon class="scomp-ic"><DocumentChecked /></el-icon>
        <strong>人类遗传资源合规清单</strong>
        <div class="scomp-spacer"></div>
        <el-select v-model="tableFilterDraft.statusFilter" clearable placeholder="状态" size="small" style="width: 140px">
          <el-option v-for="s in statuses" :key="s" :label="s" :value="s" />
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <span class="scomp-count">共 {{ rows.length }} 项</span>
      </div>

      <TableScrollRegion label="人类遗传资源合规清单表">
        <el-table data-ctms-table-id="b2bf8832-1" :data="rows" border stripe size="small" class="project-display-table">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="title" label="合规检查项" width="280" fixed="left" show-overflow-tooltip />
        <el-table-column prop="basis" label="法规依据" width="200" show-overflow-tooltip />
        <el-table-column prop="owner" label="责任方" width="110" align="center" />
        <el-table-column prop="detail" label="说明" min-width="340" show-overflow-tooltip />
        <el-table-column label="状态" width="106" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="statusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="截止" width="110" align="center" fixed="right">
          <template #default="scope">
            <span :class="{ 'scomp-due': scope.row.due }">{{ scope.row.due || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" align="center" fixed="right">
          <template #default="scope">
            <span class="scomp-action-object">{{ scope.row.title }}</span>
            <el-button type="primary" text v-if="canEditCompliance && scope.row.status !== '已完成'"   size="small" :aria-label="`标记完成：${scope.row.title}`" @click="updateStatus(scope.row, '已完成')">标记完成</el-button>
            <el-button type="primary" text v-else-if="canEditCompliance"   size="small" :aria-label="`改为待核实：${scope.row.title}`" @click="updateStatus(scope.row, '待核实')">待核实</el-button>
            <span v-else>只读</span>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    <div class="scomp-card">
      <div class="scomp-toolbar">
        <el-icon class="scomp-ic"><Calendar /></el-icon>
        <strong>保藏单位年度报告</strong>
        <span class="scomp-basis">细则 第三十条</span>
        <div class="scomp-spacer"></div>
        <el-button size="small" @click="showReportItems = !showReportItems">
          {{ showReportItems ? '隐藏' : '查看' }}应载明事项
        </el-button>
        <span class="scomp-count">已提交 {{ reportSummary.submitted }} / {{ reportSummary.total }} 期</span>
      </div>

      <el-alert title="年度报告属于保藏单位；当前项目没有可归属的报告记录。" type="info" :closable="false" show-icon />
      <TableScrollRegion label="年度报告表">
        <el-table data-ctms-table-id="b2bf8832-2" :data="annualReports" border stripe size="small" class="project-display-table">
        <el-table-column prop="year" label="年度" width="90" align="center" />
        <el-table-column label="提交截止" width="120" align="center">
          <template #default="scope">
            <span :class="{ 'scomp-due': dueSoon(scope.row) }">{{ scope.row.due }}</span>
          </template>
        </el-table-column>
        <el-table-column label="提交日期" width="120" align="center">
          <template #default="scope">{{ scope.row.submittedAt || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="scope">
            <el-tag :type="reportStatusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="填报人" width="130" align="center">
          <template #default="scope">{{ scope.row.by || '—' }}</template>
        </el-table-column>
        <el-table-column prop="note" label="说明" min-width="300" show-overflow-tooltip />
        <el-table-column label="操作" width="120" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" text v-if="canEditCompliance"   size="small" @click="submitReport(scope.row)">标记已提交</el-button>
            <span v-else>只读</span>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <div v-if="showReportItems" class="scomp-items">
        <b>年度报告应载明事项（细则 第三十条）</b>
        <ol>
          <li v-for="it in annualReportItems" :key="it">{{ it }}</li>
        </ol>
      </div>
    </div>

    <div class="scomp-tips">
      <div class="scomp-tip">
        <el-icon><Warning /></el-icon>
        <div><b>第二十七条</b>：为取得药品/医疗器械上市许可的临床试验涉及的采集活动<b>无需申请采集许可</b>；但大规模人群研究且人数 <b>&gt;3000 例</b>、重要遗传家系、特定地区须申请。</div>
      </div>
      <div class="scomp-tip">
        <el-icon><Warning /></el-icon>
        <div><b>第三十二条</b>：国际合作临床试验不涉及材料出境 <b>无需批准但须备案</b>；<b>探索性研究部分须申请国际科学研究合作许可</b>；多中心不得拆分申请。</div>
      </div>
      <div class="scomp-tip">
        <el-icon><InfoFilled /></el-icon>
        <div><b>第三十七条</b>：向境外提供人类遗传资源信息需事先报告；<b>人数 &gt;500 例的外显子组/基因组测序信息资源</b>须通过安全审查。</div>
      </div>
    </div>
    </template>
  </PageFrame>
</template>

<style scoped>
.scomp-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.scomp-view > * { flex: 0 0 auto; min-width: 0; }
.scomp-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.scomp-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.scomp-kpi.ok b { color: var(--ctms-success); }
.scomp-kpi.warn b { color: var(--ctms-warning); }
.scomp-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.scomp-kpi b { display: block; margin-top: 6px; font-size: 23px; color: #24242d; }
.scomp-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }

.scomp-note { display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px; background: #f0f6ff; border: 1px solid #dbe6ff; color: #0066f2; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.scomp-note .el-icon { margin-top: 3px; }

.scomp-card { min-width: 0; background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.scomp-toolbar { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; }
.scomp-toolbar strong { font-size: 13px; color: #24242d; }
.scomp-ic { color: #7c5cf0; font-size: 16px; }
.scomp-spacer { flex: 1; }
.scomp-count { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.scomp-due { color: #d69e00; font-weight: 600; }
.scomp-basis { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); background: #f4f4f5; border-radius: 3px; padding: 1px 6px; }
.scomp-action-object { display: none; }
.scomp-items { padding: 11px 13px 13px; border-top: 1px solid #e6e6e7; background: #f7f7f8; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.scomp-items ol { margin: 7px 0 0; padding-left: 20px; line-height: 1.9; }

.scomp-tips { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.scomp-tip { display: flex; gap: 8px; padding: 11px 13px; border-radius: 6px; background: #fbf4e2; color: #8a6a00; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.scomp-tip .el-icon { margin-top: 3px; flex: 0 0 auto; }
@media (max-width: 767px) { .scomp-kpis, .scomp-tips { grid-template-columns: minmax(0, 1fr); } .scomp-toolbar { flex-wrap: wrap; } .scomp-action-object { display: block; color: var(--ctms-text-secondary); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); overflow-wrap: anywhere; } }
</style>
