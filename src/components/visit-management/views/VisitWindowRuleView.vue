<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Download, InfoFilled } from '@element-plus/icons-vue'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { visitRuleUsage } from '../../../utils/visitRuleUsage.js'

const {
  windowRules, projectVisits, currentVersion, exportCsv, workspaceProjectNo
} = useVisitManagement()

/** 关联访视按项目、版本、访视组及名称对应规则。 */
const rows = computed(() => windowRules.value.map(r => ({ ...r, usage: visitRuleUsage(projectVisits.value, r) })))

/** 无窗口的访视提醒：这类访视一旦错过当天就只能记为超窗 */
const noWindow = computed(() => rows.value.filter(r => !r.windowBefore && !r.windowAfter))

function exportRules() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的规则')
  exportCsv(
    `访视时间窗规则_${workspaceProjectNo.value || '项目'}_${currentVersion.value || ''}.csv`,
    ['访视组', '访视名称', '目标日', '窗口前(天)', '窗口后(天)', '窗口文案', '关联访视数', '备注'],
    rows.value.map(r => [r.group, r.visit, r.targetDay, r.windowBefore ?? 0, r.windowAfter ?? 0,
      r.windowText, r.usage, r.remark || ''])
  )
  ElMessage.success(`已导出 ${rows.value.length} 条规则（CSV）`)
}
</script>

<template>
  <PageFrame class="management-table-wrap visit-rule-view">
    <PageHeader title="访视窗规则" />
    <div class="vr-note">
      <el-icon><InfoFilled /></el-icon>
      <div>
        时间窗规则决定每条访视的<b>允许执行区间</b>（计划日期 ± 天数），超出即计为超窗。
        规则随<b>方案版本</b>生效，当前版本 <b>{{ currentVersion || '—' }}</b>。
        规则调整请通过「方案版本与访视组」发布新版本，避免影响在跑访视的判定口径。
      </div>
    </div>

    <div v-if="noWindow.length" class="vr-warn">
      有 <b>{{ noWindow.length }}</b> 个访视未设置时间窗（{{ noWindow.map(r => r.visit).join('、') }}），
      这类访视只能在计划当日完成，建议确认是否为方案有意设计。
    </div>

    <div class="project-table-toolbar visit-toolbar">
      <div class="project-table-toolbar-left">
        <strong>时间窗规则</strong>
        <span>版本 {{ currentVersion || '—' }} · 共 {{ rows.length }} 条</span>
        <span class="vr-hint">一屏对比各访视的允许执行区间；新增 / 修改请到「方案版本与访视组」的配置树</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions">
        <el-button :icon="Download" @click="exportRules">导出规则</el-button>
      </div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="访视时间窗规则">
      <el-table data-ctms-table-id="2d67d8bd-1" :data="rows" border stripe height="100%" size="small" class="project-display-table" empty-text="当前版本暂无时间窗规则">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="group" label="访视组" width="110" fixed="left" />
        <el-table-column prop="visit" label="访视名称" width="150" fixed="left" show-overflow-tooltip />
        <el-table-column prop="targetDay" label="目标日" width="110" align="center" />
        <el-table-column label="窗口前" width="86" align="center">
          <template #default="scope">{{ scope.row.windowBefore ?? 0 }} 天</template>
        </el-table-column>
        <el-table-column label="窗口后" width="86" align="center">
          <template #default="scope">{{ scope.row.windowAfter ?? 0 }} 天</template>
        </el-table-column>
        <el-table-column label="窗口范围" width="120" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="scope.row.windowText === '无窗口' ? 'info' : 'success'" effect="plain" size="small">
              {{ scope.row.windowText }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="关联访视" width="96" align="center" fixed="right">
          <template #default="scope">{{ scope.row.usage }} 次</template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="200" show-overflow-tooltip />
      </el-table>
    </TableScrollRegion>


  </PageFrame>
</template>

<style scoped>
.vr-hint { margin-left: 4px; color: var(--ctms-text-2); }
.visit-rule-view { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.vr-note, .vr-warn {
  display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.vr-note { background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d; }
.vr-note .el-icon { margin-top: 3px; }
.vr-warn { display: block; background: #fbf4e2; border: 1px solid #f0e3bd; color: #8a6a00; overflow-wrap: anywhere; }
@media (max-width: 1100px) {
  .visit-rule-view .project-table-toolbar-left { min-width: 0; height: auto; flex: 1 1 100%; flex-wrap: wrap; white-space: normal; }
  .vr-hint { flex-basis: 100%; margin-left: 0; overflow-wrap: anywhere; }
}
@media (max-width: 767px) {
  .visit-rule-view :deep(.el-table__cell.el-table-fixed-column--left),
  .visit-rule-view :deep(.el-table__cell.el-table-fixed-column--right) { position: static !important; }
}
</style>
