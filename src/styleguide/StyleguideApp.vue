<script setup>
import { computed, ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import FormRenderer from '../components/common/FormRenderer.vue'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import PaginationScrollRegion from '../components/common/PaginationScrollRegion.vue'
import SearchPanel from '../components/common/SearchPanel.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'

const dialogVisible = ref(false)
const drawerVisible = ref(false)
const filtersOpen = ref(true)
const keyword = ref('')
const phase = ref('')
const applied = ref({ keyword: '', phase: '' })
const dateRange = ref(null)
const record = ref({ project: 'CTMS-2026-001', note: '' })
const schema = {
  layout: { labelPosition: 'top', columns: 2 },
  fields: [
    { id: 'project', prop: 'project', label: '项目编号', type: 'input', required: true },
    { id: 'note', prop: 'note', label: '归档说明', type: 'textarea', span: 2 }
  ]
}
const rows = [
  { no: 'CTMS-2026-001', name: '肿瘤临床试验', phase: '进行中', evidence: '伦理批件已归档，当前快照包含已生效主合同。下次启动复核时需核对原件版本和备案日期。', budget: '120,000.00' },
  { no: 'CTMS-2026-002', name: '血液科临床试验', phase: '待补证', evidence: '伦理批件缺失，等待机构办补充材料。', budget: '82,000.00' }
]
const filteredRows = computed(() => rows.filter(row =>
  (!applied.value.keyword || (row.no + row.name).includes(applied.value.keyword)) &&
  (!applied.value.phase || row.phase === applied.value.phase)
))
const swatches = [
  { label: '主操作', token: '--ctms-primary' },
  { label: '选中背景', token: '--ctms-primary-light' },
  { label: '主要文字', token: '--ctms-text-1' },
  { label: '辅助文字', token: '--ctms-text-2' },
  { label: '边线', token: '--ctms-border' },
  { label: '表头', token: '--ctms-table-head' },
  { label: '成功', token: '--ctms-success' },
  { label: '警告', token: '--ctms-warning' },
  { label: '危险', token: '--ctms-danger' }
]

function applyFilters() {
  applied.value = { keyword: keyword.value.trim(), phase: phase.value }
}

function resetFilters() {
  keyword.value = ''
  phase.value = ''
  applyFilters()
}

async function openMessageBox() {
  await ElMessageBox.alert('材料缺少伦理批件，完成核对后再提交。', '核对提交条件', {
    type: 'warning',
    confirmButtonText: '关闭'
  }).catch(() => {})
}
</script>

<template>
  <div class="ctms-shell ctms-workspace">
    <main class="main-area">
      <PageFrame>
        <PageHeader title="CTMS 组件预览">
          <template #description>Element Plus 公共组件、状态与浮层。</template>
        </PageHeader>

        <el-card class="sg-section" shadow="never">
          <h2>颜色</h2>
          <ul class="sg-swatches">
            <li v-for="swatch in swatches" :key="swatch.token">
              <span class="sg-swatch" :style="{ background: 'var(' + swatch.token + ')' }" aria-hidden="true" />
              <span>{{ swatch.label }}</span>
            </li>
          </ul>
        </el-card>

        <el-card class="sg-section" shadow="never">
          <h2>控件状态</h2>
          <div class="sg-actions">
            <el-button type="primary">主要操作</el-button>
            <el-button size="small">紧凑操作</el-button>
            <el-button type="primary" loading>提交中</el-button>
            <el-button disabled>不可提交</el-button>
          </div>
          <el-form class="sg-fields" label-position="top">
            <el-form-item label="项目名称">
              <el-input placeholder="输入项目名称" />
            </el-form-item>
            <el-form-item label="项目编号（只读）">
              <el-input model-value="CTMS-2026-001" readonly />
            </el-form-item>
            <el-form-item label="归档编号（禁用）">
              <el-input model-value="未分配" disabled />
            </el-form-item>
            <el-form-item label="项目状态（禁用）">
              <el-select model-value="待补证" disabled>
                <el-option label="待补证" value="待补证" />
              </el-select>
            </el-form-item>
            <el-form-item label="归档编号（紧凑）">
              <el-input placeholder="输入归档编号" size="small" />
            </el-form-item>
            <el-form-item label="归档编号（紧凑禁用）">
              <el-input model-value="未分配" size="small" disabled />
            </el-form-item>
            <el-form-item label="项目状态（紧凑禁用）">
              <el-select model-value="待补证" size="small" disabled>
                <el-option label="待补证" value="待补证" />
              </el-select>
            </el-form-item>
            <el-form-item label="伦理批件编号" required error="请填写伦理批件编号">
              <el-input placeholder="输入批件编号" />
            </el-form-item>
            <el-form-item label="核对日期">
              <el-date-picker v-model="dateRange" type="daterange" start-placeholder="开始日期" end-placeholder="结束日期" />
            </el-form-item>
          </el-form>
        </el-card>

        <section class="ctms-surface" aria-label="试验列表">
          <h2 class="ctms-surface-heading">试验列表</h2>
          <SearchPanel v-model:open="filtersOpen" @query="applyFilters" @reset="resetFilters">
            <el-input v-model="keyword" aria-label="关键词" placeholder="编号或项目名称" clearable />
            <el-select v-if="filtersOpen" v-model="phase" aria-label="项目状态" placeholder="选择项目状态" clearable>
              <el-option label="进行中" value="进行中" />
              <el-option label="待补证" value="待补证" />
            </el-select>
          </SearchPanel>
          <TableScrollRegion label="试验列表">
            <el-table data-ctms-table-id="ef5fe7b6-1" :data="filteredRows" size="small" style="width: 100%">
              <el-table-column prop="no" label="项目编号" width="144" />
              <el-table-column prop="name" label="项目名称" min-width="160" show-overflow-tooltip />
              <el-table-column prop="evidence" label="证据摘要" min-width="228" />
              <el-table-column prop="budget" label="预算（元）" width="128" align="right" />
              <el-table-column label="状态" width="96">
                <template #default="{ row }">
                  <el-tag :type="row.phase === '进行中' ? 'success' : 'warning'">{{ row.phase }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="84">
                <template #default>
                  <el-button type="primary" text size="small" @click="drawerVisible = true">详情</el-button>
                </template>
              </el-table-column>
            </el-table>
          </TableScrollRegion>
          <PaginationScrollRegion label="试验列表">
            <el-pagination layout="total, prev, pager, next" :total="filteredRows.length" />
          </PaginationScrollRegion>
        </section>

        <el-card class="sg-section" shadow="never">
          <h2>浮层</h2>
          <div class="sg-actions">
            <el-button type="primary" @click="dialogVisible = true">打开编辑弹窗</el-button>
            <el-button @click="drawerVisible = true">打开详情抽屉</el-button>
            <el-button @click="openMessageBox">打开消息框</el-button>
            <el-popover placement="bottom" trigger="click" teleported>
              <template #reference>
                <el-button>打开说明浮层</el-button>
              </template>
              核对版本和归档日期。
            </el-popover>
          </div>
        </el-card>
      </PageFrame>
    </main>

    <el-dialog v-model="dialogVisible" title="编辑归档说明" width="560px" align-center append-to-body>
      <FormRenderer v-model="record" :schema="schema" />
      <template #footer>
        <el-button @click="dialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="drawerVisible" title="试验资料" size="min(100vw, 480px)" append-to-body>
      <el-form label-position="top">
        <el-form-item label="项目编号">
          <el-input model-value="CTMS-2026-001" readonly />
        </el-form-item>
        <el-form-item label="归档状态">
          <el-tag type="warning">待补证</el-tag>
        </el-form-item>
      </el-form>
    </el-drawer>
  </div>
</template>

<style scoped>
.sg-section { border-radius: var(--ctms-radius-card); }
.sg-section h2, .ctms-surface-heading { margin: 0; font-size: var(--ctms-fs-section-title); line-height: 24px; font-weight: 600; }
.sg-section h2 { margin-bottom: var(--space-4); }
.sg-swatches, .sg-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.sg-swatches { margin: 0; padding: 0; list-style: none; gap: var(--space-4); }
.sg-swatches li { display: flex; align-items: center; gap: var(--space-2); }
.sg-swatch { width: 24px; height: 24px; border-radius: var(--radius-sm); border: 1px solid var(--ctms-border); }
.sg-actions > .el-button { margin: 0; }
.sg-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 0 var(--space-4); margin-top: var(--space-4); }
.sg-fields :deep(.el-date-editor) { width: 100%; }
.sg-section :deep(.el-card__body) { padding: var(--space-4); }
</style>
