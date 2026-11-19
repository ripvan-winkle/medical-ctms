<script setup>
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import PageHeader from '../../components/common/PageHeader.vue'
import PageFrame from '../../components/common/PageFrame.vue'
import PaginationScrollRegion from '../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, ref } from 'vue'
import { Plus, Search } from '@element-plus/icons-vue'
import { useListPagination } from '../../composables/useListPagination.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
// 角色名单与范围一律取自「角色管理」，不在这里另抄一份
import { ALL_ROLE_NAMES, ROLE_SCOPES, currentAccount } from '../../data/platformManagement.js'

const props = defineProps({
  title: { type: String, default: '' },
  menuKey: { type: String, default: '' },
  rows: { type: Array, default: () => [] }
})
const emit = defineEmits(['open', 'create'])

const keyword = ref('')
const filterValue = ref('')

const configs = {
  role: {
    keyword: '角色名称 / 权限',
    filterLabel: '权限范围',
    filterField: 'scope',
    filterOptions: ROLE_SCOPES,
    columns: [
      ['name', '角色名称', 150], ['scope', '权限范围', 100], ['users', '用户数', 80],
      ['permissions', '主要权限', 320], ['enabled', '状态', 90]
    ]
  },
  user: {
    keyword: '姓名 / 登录账号 / 角色 / 所属机构',
    filterLabel: '角色',
    filterField: 'role',
    filterOptions: ALL_ROLE_NAMES,
    columns: [
      ['name', '姓名', 90], ['account', '登录账号', 120], ['role', '角色/中心', 200],
      ['company', '所属机构', 200], ['projects', '项目数', 70], ['status', '状态', 70]
    ]
  },
  company: {
    keyword: '公司名称 / 联系人',
    filterLabel: '公司类型',
    filterField: 'type',
    filterOptions: ['申办方', 'CRO', 'SMO'],
    columns: [
      ['name', '公司名称', 260], ['type', '类型', 90], ['contact', '联系人', 100],
      ['phone', '联系方式', 140], ['projects', '合作项目', 90], ['status', '状态', 90]
    ]
  },
  dictionary: {
    keyword: '字典编码 / 名称 / 值',
    filterLabel: '启用状态',
    filterField: 'enabled',
    filterOptions: [{ label: '启用', value: true }, { label: '停用', value: false }],
    columns: [
      ['code', '字典编码', 170], ['name', '字典名称', 170], ['value', '字典值', 220],
      ['order', '排序', 80], ['enabled', '状态', 90]
    ]
  },
  workflow: {
    keyword: '流程名称 / 模块 / 审批角色',
    filterLabel: '流程方式',
    filterField: 'mode',
    filterOptions: ['串行', '并行'],
    columns: [
      ['name', '流程名称', 200], ['module', '所属模块', 120], ['nodeCount', '节点数', 70],
      ['modes', '节点方式', 160], ['timeLimit', '时限', 90], ['approvers', '审批角色', 220], ['status', '状态', 80]
    ]
  },
  message: {
    keyword: '规则名称 / 触发事件 / 提醒对象',
    filterLabel: '状态',
    filterField: 'status',
    filterOptions: ['启用', '停用'],
    columns: [
      ['name', '规则名称', 220], ['event', '触发事件', 150], ['advanceHours', '提前提醒', 100],
      ['receivers', '提醒对象', 220], ['channels', '发送方式', 160], ['status', '状态', 90]
    ]
  },
  log: {
    keyword: '用户 / 模块 / 业务对象',
    filterLabel: '操作类型',
    filterField: 'action',
    filterOptions: ['审批', '状态变更', '登记问题', 'EDC同步'],
    columns: [
      ['time', '操作时间', 170], ['user', '操作人', 100], ['module', '模块', 150],
      ['action', '操作类型', 110], ['target', '业务对象', 170], ['ip', 'IP地址', 120], ['result', '结果', 90]
    ]
  }
}

const identityColumns = {
  role: ['name'], user: ['name', 'account'], company: ['name'],
  dictionary: ['code'], workflow: ['name'], message: ['name'], log: ['time']
}
const isIdentityColumn = column => (identityColumns[props.menuKey] || []).includes(column[0])

const config = computed(() => {
  const base = configs[props.menuKey] || configs.role
  if (props.menuKey !== 'user') return base
  return {
    ...base,
    filterOptions: [...new Set(props.rows.map(item => item.role).filter(Boolean))]
  }
})

// 计算每个用户的展示角色（含中心数量提示）
const userDisplayRoles = computed(() => {
  if (props.menuKey !== 'user') return {}
  const map = {}
  props.rows.forEach(row => {
    if (!row.projectRoles) return
    const allRoles = [...new Set(row.projectRoles.flatMap(pr => pr.roles || []))]
    const totalCenters = row.projectRoles.reduce((sum, pr) => sum + (pr.centerIds || []).length, 0)
    const roleStr = allRoles.join('、')
    const centerHint = totalCenters > 0 ? `（${totalCenters}个中心）` : ''
    map[row.account] = roleStr + centerHint
  })
  return map
})

const filteredRows = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  return props.rows.filter((row) => {
    const matchKey = !key || Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(key))
    const field = config.value.filterField
    const matchFilter = filterValue.value === '' || filterValue.value === null || row[field] === filterValue.value
    // 为 user 类型行补充展示字段
    if (props.menuKey === 'user' && row.account) {
      row._displayRole = userDisplayRoles.value[row.account] || row.role
      row._centerCount = (row.projectRoles || []).reduce((sum, pr) => sum + (pr.centerIds || []).length, 0)
    }
    return matchKey && matchFilter
  })
})

const { currentPage, pageSize, pagedRows, total } = useListPagination(filteredRows)
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, 'hospital', 'platform', props.menuKey])), { keyword, filterValue, currentPage, pageSize }, total)

function cellText(row, key) {
  if (key === 'role' && props.menuKey === 'user') {
    return row._displayRole || row[key] || '-'
  }
  if (key === 'enabled') return row[key] ? '启用' : '停用'
  if (key === 'timeLimit') return row[key] != null ? `${row[key]} 小时` : '-'
  if (key === 'advanceHours') return row[key] > 0 ? `提前 ${row[key]} 小时` : '即时提醒'
  if (key === 'modes' && row.nodes) {
    return row.nodes.map(n => n.mode).join(' / ')
  }
  if (key === 'approvers' && row.nodes) {
    const roles = [...new Set(row.nodes.flatMap(n => n.approverRoles || []))]
    return roles.join(' / ') || '-'
  }
  return row[key]
}

function tagType(value) {
  if (value === true || value === '启用' || value === '成功' || value === '合作中') return 'success'
  if (value === false || value === '停用') return 'info'
  return 'info'
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, filterValue })
</script>

<template>
  <PageFrame class="platform-option-panel platform-list-panel">
    <PageHeader :title="title">
      <template #description>共 {{ filteredRows.length }} 条</template>
    </PageHeader>
    <div class="ctms-surface ctms-managed-list">
    <div class="project-table-toolbar platform-list-toolbar">
      <div class="project-table-toolbar-right platform-list-actions ctms-filter-strip">
        <el-input
          v-model="tableFilterDraft.keyword"
          clearable
          :placeholder="config.keyword"
          aria-label="搜索当前设置"
          class="platform-list-search"
          :prefix-icon="Search"
        />
        <el-select v-model="tableFilterDraft.filterValue" clearable :placeholder="config.filterLabel" :aria-label="config.filterLabel" class="platform-list-filter">
          <el-option
            v-for="item in config.filterOptions"
            :key="typeof item === 'object' ? String(item.value) : item"
            :label="typeof item === 'object' ? item.label : item"
            :value="typeof item === 'object' ? item.value : item"
          />
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
      </div>
      <el-button v-if="menuKey !== 'log'" type="primary" :icon="Plus" @click="emit('create')">新建</el-button>
    </div>

    <TableScrollRegion class="list-table-scroll platform-list-scroll" :label="`${title}列表`">
      <el-table :key="menuKey" data-ctms-table-id="4ba6d3ac-1" :data-ctms-table-variant="menuKey"
        :data="pagedRows"
        size="small"
        height="100%"
        class="platform-display-table"
      >
        <el-table-column type="index" label="序号" width="58" align="center" fixed="left" />
        <el-table-column
          v-for="column in config.columns"
          :key="column[0]"
          :prop="column[0]"
          :label="column[1]"
          :width="isIdentityColumn(column) ? column[2] : undefined"
          :min-width="isIdentityColumn(column) ? undefined : column[2]"
          :fixed="isIdentityColumn(column) ? 'left' : ['enabled', 'status', 'result'].includes(column[0]) ? 'right' : undefined"
          show-overflow-tooltip
        >
          <template #default="scope">
            <el-tag
              v-if="['enabled', 'status', 'result'].includes(column[0])"
              :type="tagType(column[0] === 'enabled' ? scope.row.enabled : scope.row[column[0]])"
              effect="plain"
              size="small"
            >
              {{ cellText(scope.row, column[0]) }}
            </el-tag>
            <span v-else>{{ cellText(scope.row, column[0]) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   size="small" :aria-label="`${menuKey === 'log' ? '查看' : '设置'} ${scope.row.name || scope.row.code || scope.row.account || '记录'}${scope.row.name && scope.row.account ? `（${scope.row.account}）` : ''}`" @click="emit('open', scope.row)">
              {{ menuKey === 'log' ? '详情' : '设置' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="系统设置">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="filteredRows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>
    </div>
  </PageFrame>
</template>

<style scoped>
.platform-list-scroll:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: -2px; }
</style>
