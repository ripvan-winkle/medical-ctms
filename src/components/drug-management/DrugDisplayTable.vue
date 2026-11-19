<script setup>
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import PaginationScrollRegion from '../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, ref } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { drugInventoryRows } from '../../data/drugManagement.js'

import { useListPagination } from '../../composables/useListPagination.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { currentAccount } from '../../data/platformManagement.js'

/**
 * 药品总览 —— **只读视图**
 *
 * 2026-10-22 需求：总览去掉操作，只做查看逻辑。
 * 行内操作（发放 / 回收 / 退回 / 隔离 / 质检报告）在各自的流转子页登记；
 * 本页点击行打开详情抽屉（同样只读）。收货方取最近一次「接收」记录。
 */

const { projectId, projectNo: workspaceProjectNo, currentProject } = useWorkspaceProject()
const ownerProjectId = projectId.value
const { role } = useRoleManagement()
const REFERENCE_DATE = new Date('2026-09-03')

function deriveStatuses(row) {
  const statuses = []
  if (Number(row.availableQty || 0) <= Number(row.minStock || 0)) statuses.push('低库存')
  const days = (new Date(row.expireDate) - REFERENCE_DATE) / 86400000
  if (days <= (row.expireWarnDays || 90)) statuses.push('近效期')
  if (Number(row.isolatedQty || 0) > 0) statuses.push('已隔离')
  return statuses.length ? statuses : ['正常']
}

const inventory = computed(() => drugInventoryRows.map(item => ({
  ...item,
  statuses: Array.isArray(item.statuses) && item.statuses.length ? [...item.statuses] : deriveStatuses(item),
  logs: (item.logs || []).map(x => ({ ...x })),
  reports: (item.reports || []).map(x => ({ ...x }))
})))
const keyword=ref(''); const stockStatus=ref('')
const emit = defineEmits(['view-detail'])

const projectInventory=computed(()=>inventory.value.filter(item=>item.projectNo===workspaceProjectNo.value))
const rows=computed(()=>{
  const key=keyword.value.trim().toLowerCase()
  return projectInventory.value.filter(item=>(!key||[item.drug,item.batch,item.randomCode,item.location].some(v=>String(v||'').toLowerCase().includes(key)))&&(!stockStatus.value||(item.statuses||[]).includes(stockStatus.value)))
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
useRoleListState(role, JSON.stringify([currentAccount, String(ownerProjectId || ''), 'drug', 'overview']), { keyword, stockStatus, currentPage, pageSize }, total)

const lowCount=computed(()=>projectInventory.value.filter(item=>(item.statuses||[]).includes('低库存')).length)
const expiryCount=computed(()=>projectInventory.value.filter(item=>(item.statuses||[]).includes('近效期')).length)
function statusType(v){if(v==='正常')return'success';if(v==='近效期')return'warning';if(v==='低库存'||v==='已隔离')return'danger';return'info'}
function openDetail(row){emit('view-detail', row)}

/** 最近一次「接收」记录的收货方（没有则 —） */
function latestReceiver(row){
  const receives=(row.logs||[]).filter(l=>l.type==='接收'&&l.receiver)
  return receives.length?receives[receives.length-1].receiver:'—'
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, stockStatus })
</script>

<template>
  <div class="management-table-wrap">
    <div class="project-table-toolbar drug-overview-toolbar">
      <div class="project-table-toolbar-left">
        <strong>药品总览</strong>
        <span>共 {{ rows.length }} 条</span>
        <span class="drug-view-hint">只读视图 · 点行看详情 · 入库请到「药品接收」</span>
      </div>
      <div class="project-table-toolbar-right ctms-filter-strip">
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="药品 / 批号 / 随机编码 / 位置" class="management-search" :prefix-icon="Search"/>
        <el-select v-model="tableFilterDraft.stockStatus" clearable placeholder="药品状态" class="management-select">
          <el-option v-for="item in ['正常','低库存','近效期','已隔离']" :key="item" :label="item" :value="item"/>
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
      </div>
    </div>
    <div v-if="lowCount || expiryCount" class="prominent-warning-panel drug-warning-panel">
      <div class="prominent-warning-title">
        <span class="prominent-warning-icon">!</span>
        <div>
          <strong>药品库存预警</strong>
          <span>请及时补货并确认近效期药品处理</span>
        </div>
      </div>
      <div class="prominent-warning-metrics">
        <div class="prominent-warning-metric danger"><span>低库存</span><b>{{ lowCount }}</b><em>批次</em></div>
        <div class="prominent-warning-metric warning"><span>近效期</span><b>{{ expiryCount }}</b><em>批次</em></div>
      </div>
    </div>
    <TableScrollRegion class="list-table-scroll" label="药品库存总览表格">
      <el-table data-ctms-table-id="8bdfc11f-1"
        :data="pagedRows"
        border
        stripe
        height="100%"
        size="small"
        class="project-display-table drug-overview-table"
        @row-click="openDetail"
      >
        <el-table-column type="index" label="序号" width="58" align="center" fixed="left"/>
        <el-table-column prop="drug" label="药品名称" width="120" fixed="left"/>
        <el-table-column prop="spec" label="规格" width="100"/>
        <el-table-column prop="batch" label="批号" width="110"/>
        <el-table-column prop="expireDate" label="有效期" width="110"/>
        <el-table-column prop="randomCode" label="随机编码" min-width="170" show-overflow-tooltip/>
        <el-table-column prop="location" label="库存位置" width="145" show-overflow-tooltip/>
        <el-table-column prop="totalQty" label="累计接收" width="90" align="right"/>
        <el-table-column label="收货方" width="120" show-overflow-tooltip>
          <template #default="scope">{{ latestReceiver(scope.row) }}</template>
        </el-table-column>
        <el-table-column prop="availableQty" label="可用库存" width="90" align="right"/>
        <el-table-column prop="isolatedQty" label="隔离" width="70" align="right"/>
        <el-table-column prop="recoveredQty" label="已回收" width="80" align="right"/>
        <el-table-column label="状态" width="190" fixed="right">
          <template #default="scope">
            <div class="drug-status-tags">
              <el-tag v-for="status in scope.row.statuses" :key="status" :type="statusType(status)" effect="plain" size="small">{{status}}</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" align="center" fixed="right">
          <template #default="scope"><el-button type="primary" text   :aria-label="`查看 ${scope.row.drug} 批号 ${scope.row.batch}`" @click.stop="openDetail(scope.row)">查看</el-button></template>
        </el-table-column>
        <!-- 区分「该项目本就没有药品库存」与「筛选后无匹配」，避免只显示干巴巴的"暂无数据" -->
        <template #empty>
          <div class="drug-empty">
            <template v-if="!projectInventory.length">
              <b>当前项目暂无药品库存记录</b>
              <span>
                项目「{{ currentProject?.name || '—' }}」（{{ workspaceProjectNo || '未指定项目' }}）
                尚未接收试验用药品。药品接收后会自动出现在此处。
              </span>
            </template>
            <template v-else>
              <b>没有符合筛选条件的批次</b>
              <span>当前项目共 {{ projectInventory.length }} 个批次，请调整药品状态或关键字后重试。</span>
            </template>
          </div>
        </template>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="药品">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="rows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>

  </div>
</template>

<style scoped>
.drug-status-tags{display:flex;align-items:center;gap:4px;flex-wrap:wrap;line-height:1}
.drug-overview-table :deep(.el-table__row){cursor:pointer}
.drug-view-hint{font-size:var(--ctms-fs-aux);line-height:var(--ctms-lh-aux);color:var(--ctms-text-2)}
@media (max-width: 767px) {
  .drug-overview-toolbar { align-items: stretch; flex-direction: column; gap: 8px; }
  .drug-overview-toolbar .project-table-toolbar-left { width: 100%; height: auto; flex-wrap: wrap; white-space: normal; }
  .drug-overview-toolbar .drug-view-hint { flex-basis: 100%; }
  .drug-overview-toolbar .project-table-toolbar-right { flex: 0 0 auto; width: 100%; justify-content: flex-start; }
  .drug-overview-toolbar :deep(.management-search) { width: 100%; }
}
.drug-empty { display: flex; flex-direction: column; gap: 6px; padding: 26px 12px; color: var(--ctms-text-2); }
.drug-empty b { font-size: var(--ctms-fs-body); line-height:var(--ctms-lh-body); color: #50505b; font-weight: 600; }
.drug-empty span { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
</style>
