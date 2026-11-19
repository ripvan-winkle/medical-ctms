<script setup>
import TableScrollRegion from '../../../common/TableScrollRegion.vue'
import { computed, reactive, ref, toRef } from 'vue'
import { useRoleListState } from '../../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../../composables/useRoleManagement.js'
import { currentAccount } from '../../../../data/platformManagement.js'
import { ElMessage } from 'element-plus'
import { CopyDocument, Connection } from '@element-plus/icons-vue'
import { flowableApiContract } from '../../../../data/flowableWorkflow.js'
import SearchPanel from '../../../common/SearchPanel.vue'

/**
 * Flowable REST 接口契约
 * 列出本模块前端调用的全部引擎端点，供后端对接时逐条实现。
 */

/**
 * 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied
 */
const EMPTY_FILTER = { keyword: '', module: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
const { role } = useRoleManagement()
useRoleListState(role, JSON.stringify([currentAccount, 'hospital', 'workflow-api']), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])), searchOpen
})

function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}

const modules = computed(() => [...new Set(flowableApiContract.map(x => x.module))])

const rows = computed(() => {
  const k = applied.keyword.trim().toLowerCase()
  return flowableApiContract.filter(x => {
    if (applied.module && x.module !== applied.module) return false
    if (k && ![x.path, x.desc, x.used, x.method].some(v => String(v || '').toLowerCase().includes(k))) return false
    return true
  })
})

function methodType(m) {
  return { GET: 'success', POST: 'primary', PUT: 'warning', DELETE: 'danger' }[m] || 'info'
}

function copyPath(row) {
  navigator.clipboard?.writeText(row.path).then(
    () => ElMessage.success('接口路径已复制'),
    () => ElMessage.warning('复制失败')
  )
}
</script>

<template>
  <div class="wfa">
    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="搜索接口路径 / 说明" size="small" style="width: 240px" />
      <el-select v-if="searchOpen" v-model="draft.module" clearable placeholder="模块" size="small" style="width: 130px">
        <el-option v-for="m in modules" :key="m" :label="m" :value="m" />
      </el-select>
    </SearchPanel>
    <div class="wfa-count-bar">共 {{ rows.length }} 个接口</div>

    <TableScrollRegion label="流程接口契约">
    <el-table data-ctms-table-id="ac4ae6f5-1" :data="rows" border stripe size="small" class="project-display-table" max-height="380">
      <el-table-column prop="module" label="模块" width="100" align="center" />
      <el-table-column label="方法" width="88" align="center">
        <template #default="scope">
          <el-tag :type="methodType(scope.row.method)" effect="plain" size="small">{{ scope.row.method }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="路径" min-width="330">
        <template #default="scope"><span class="wfa-path">{{ scope.row.path }}</span></template>
      </el-table-column>
      <el-table-column prop="desc" label="说明" min-width="330" show-overflow-tooltip />
      <el-table-column prop="used" label="用于" width="130" show-overflow-tooltip />
      <el-table-column label="操作" width="80" align="center" fixed="right">
        <template #default="scope">
          <el-button type="primary" text   size="small" :icon="CopyDocument" @click="copyPath(scope.row)">复制</el-button>
        </template>
      </el-table-column>
    </el-table>
    </TableScrollRegion>

    <div class="wfa-note">
      <el-icon><Connection /></el-icon>
      <div>
        <b>对接说明</b>
        <p>
          1. 前端统一通过网关前缀 <code>/flowable-service</code> 访问引擎，网关转发至 Flowable REST（默认
          <code>/flowable-rest/service</code>）；
          2. 认证沿用 CTMS 现有 Bearer Token，由网关换取 Flowable 引擎身份（<code>flowable-rest</code> 的 Basic Auth 或
          IDM 集成）；
          3. 流程变量（variables）需与业务字段约定一致，建议：<code>businessKey</code>=项目编号、
          <code>initiator</code>=发起人、<code>outcome</code>=approve|reject|supplement；
          4. 流程定义变更后需重新部署并生成新版本，<b>运行中实例继续沿用原版本</b>（Flowable 默认行为）；
          5. 审批留痕可直接查询 <code>HistoricTaskInstance</code> + <code>HistoricVariableInstance</code>，
          与 CTMS 审计留痕模块对齐。
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wfa { display: flex; flex-direction: column; gap: 10px; }
.wfa-count-bar { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); padding: 2px 2px 0; }
.wfa-path { font-family: Menlo, Consolas, monospace; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #5b3fd0; }
.wfa-note {
  display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px;
  background: #f7f7f8; color: #50505b; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
}
.wfa-note .el-icon { margin-top: 3px; flex: 0 0 auto; color: #0066f2; }
.wfa-note b { color: #24242d; font-size: 12px; }
.wfa-note p { margin: 5px 0 0; }
.wfa-note code { background: #fff; padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #5b3fd0; }
</style>
