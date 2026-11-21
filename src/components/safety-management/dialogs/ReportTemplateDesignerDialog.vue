<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useSafetyManagement } from '../../../composables/useSafetyManagement.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { projectRows } from '../../../data/projectManagement.js'
import { safetyMenuRoles } from '../../../data/sidebarMenus.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { safetyPreviewRecords } from '../../../utils/safetyPreviewScope.js'
import { ArrowDown, ArrowUp, Check, Close, Document, Refresh, View } from '@element-plus/icons-vue'
import ReportPreview from '../ReportPreview.vue'
import {
  reportFieldDict,
  reportFieldLabel,
  REPORT_FIELD_GROUPS,
  REPORT_REQUIRED_FIELDS,
  safetyTypeOptions
} from '../../../data/safetyManagement.js'
import {
  addReportTemplate,
  bumpTemplateVersion,
  missingRequiredFields,
  publishReportTemplate,
  saveReportTemplate
} from '../../../data/reportTemplates.js'

/**
 * 报告模板设计器
 *
 * 布局：左「字段字典」勾选字段 → 中「画布」排序 / 删字段 / 改分组标题 → 右「属性」版式
 * → 下「实时预览」用一条真实事件渲染，改一下马上能看到。
 *
 * ⚠️ 字段**只能从字段字典里选**，不能自己造 —— 这是「报告字段 ↔ 业务属性」能一直对得上的前提。
 * ⚠️ 发布时校验法规必填字段：缺了就不允许发布（`missingRequiredFields`）。
 */
const props = defineProps({
  /** 编辑现有模板；不传 = 新建 */
  template: { type: Object, default: null },
  enabled: { type: Boolean, default: false },
  canEdit: { type: Function, default: () => false }
})
const emit = defineEmits(['close', 'saved'])

const blank = () => ({
  name: '未命名报告模板',
  eventType: 'SUSAR',
  scope: '机构标准',
  header: { org: '医药**附属医院', title: 'SAE / SUSAR 个例安全性报告', subtitle: '' },
  footer: { statement: '本报告由 CTMS 依据报告模板自动生成，数据来源为安全事件记录与试验参与者主数据，未经授权不得修改。', signOff: '研究者签名 / 日期' },
  sections: REPORT_FIELD_GROUPS.map(g => ({ key: g.key, title: g.label, fields: [] }))
})

const draft = reactive(blank())
const root = ref(null)
const { projectId, projectNo } = useWorkspaceProject()
const { projectRecords } = useSafetyManagement()
const { role } = useRoleManagement()
const previewAllowed = computed(() => props.enabled && hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'safety', { key: 'events' }, safetyMenuRoles))
const { markBaseline } = useFormLeaveGuard(draft, () => true, () => {})
const previewRecordId = ref(null)
const showPreview = ref(true)

/** 打开时把模板拷进草稿（深拷贝，取消不影响原模板） */
watch(() => props.template, () => {
  const src = props.template
  const base = src
    ? JSON.parse(JSON.stringify({
        name: src.name, eventType: src.eventType, scope: src.scope,
        header: src.header, footer: src.footer, sections: src.sections
      }))
    : blank()
  // sections 始终铺满 A~H，勾选/取消只动 fields，避免反复增删分组
  const byKey = Object.fromEntries((base.sections || []).map(s => [s.key, s]))
  base.sections = REPORT_FIELD_GROUPS.map(g => byKey[g.key] || { key: g.key, title: g.label, fields: [] })
  Object.assign(draft, base)
  const first = previewAllowed.value ? projectRecords.value.find(r => r.eventType === base.eventType) : null
  previewRecordId.value = first?.id ?? null
  markBaseline()
}, { immediate: true })

/* ---------- 字段字典 ---------- */
const picked = computed(() => new Set(draft.sections.flatMap(s => s.fields)))
const has = key => picked.value.has(key)
function toggleField(key) {
  const field = reportFieldDict.find(f => f.key === key)
  const section = draft.sections.find(s => s.key === field.group)
  const i = section.fields.indexOf(key)
  if (i >= 0) section.fields.splice(i, 1)
  else section.fields.push(key)
}
const dictOfGroup = key => reportFieldDict.filter(f => f.group === key)

/* ---------- 画布 ---------- */
const activeSections = computed(() => draft.sections.filter(s => s.fields.length))
const fieldLabelOf = key => reportFieldLabel({ key })
const isRequired = key => REPORT_REQUIRED_FIELDS.includes(key)
async function move(section, i, delta) {
  const j = i + delta
  if (j < 0 || j >= section.fields.length) return
  const [x] = section.fields.splice(i, 1)
  section.fields.splice(j, 0, x)
  await nextTick()
  const item = [...(root.value?.querySelectorAll('.rtd-item') || [])].find(node => node.dataset.fieldKey === String(x) && node.dataset.sectionKey === String(section.key))
  const preferred = item?.querySelector(delta < 0 ? '[data-action="up"]' : '[data-action="down"]')
  const alternate = item?.querySelector(delta < 0 ? '[data-action="down"]' : '[data-action="up"]')
  ;(preferred && !preferred.disabled ? preferred : alternate && !alternate.disabled ? alternate : item?.querySelector('[data-action="remove"]'))?.focus()
}
function removeField(section, i) { section.fields.splice(i, 1) }
function clearSection(section) { section.fields.splice(0) }

const totalFields = computed(() => activeSections.value.reduce((n, s) => n + s.fields.length, 0))
const missing = computed(() => missingRequiredFields({ sections: activeSections.value }))
const canPublish = computed(() => totalFields.value > 0 && missing.value.length === 0)

/* ---------- 预览 ---------- */
const previewCandidates = computed(() => safetyPreviewRecords(projectRecords.value, projectNo.value, previewAllowed.value, draft.eventType))
const previewRecord = computed(() => previewCandidates.value.find(r => r.id === previewRecordId.value) || null)
watch(previewCandidates, rows => { if (!rows.some(row => row.id === previewRecordId.value)) previewRecordId.value = rows[0]?.id ?? null })
const previewFields = computed(() => {
  const set = picked.value
  return reportFieldDict.filter(f => set.has(f.key))
})

/* ---------- 保存 / 发布 ---------- */
function collect(remark) {
  return {
    name: draft.name.trim() || '未命名报告模板',
    eventType: draft.eventType,
    scope: draft.scope,
    header: { ...draft.header },
    footer: { ...draft.footer },
    sections: activeSections.value.map(s => ({ ...s, fields: [...s.fields] })),
    remark
  }
}
function saveDraft() {
  if (!props.canEdit()) return ElMessage.warning('模板、项目或角色已变化，请恢复后继续')
  if (!totalFields.value) return ElMessage.warning('至少选择一个报告字段')
  const row = props.template ? saveReportTemplate(props.template.id, collect('保存草稿')) : addReportTemplate(collect('新建模板'))
  if (!row) return ElMessage.warning('模板已不存在，请返回列表')
  markBaseline()
  ElMessage.success('草稿已保存')
  emit('saved')
}
function publish() {
  if (!props.canEdit()) return ElMessage.warning('模板、项目或角色已变化，请恢复后继续')
  if (!totalFields.value) return ElMessage.warning('至少选择一个报告字段')
  if (!canPublish.value) {
    return ElMessage.warning(`法规必填字段缺失 ${missing.value.length} 项，无法发布：${missing.value.map(fieldLabelOf).join('、')}`)
  }
  const row = props.template
    ? saveReportTemplate(props.template.id, collect('保存并发布'))
    : addReportTemplate(collect('新建并发布'))
  if (!row) return ElMessage.warning('模板已不存在，请返回列表')
  const res = publishReportTemplate(row.id)
  if (!res.ok) return ElMessage.warning(`发布失败：仍缺 ${res.missing.length} 项法规必填字段`)
  markBaseline()
  ElMessage.success(`已发布「${row.name}」${row.version}（同类型的旧版本已自动停用）`)
  emit('saved')
}
</script>

<template>
  <PageFrame kind="workspace" ref="root" class="rtd-page">
    <PageHeader :title="template ? `报告模板设计器 · ${template.name}` : '新建报告模板'"><template #back><PageBackButton @click="emit('close')">返回模板列表</PageBackButton></template></PageHeader>
    <div class="rtd">
      <!-- 左：字段字典 -->
      <aside class="rtd-pane rtd-dict">
        <div class="rtd-pane-head">
          <b>字段字典</b>
          <span>共 {{ reportFieldDict.length }} 项 · 已选 {{ totalFields }}</span>
        </div>
        <div class="rtd-pane-body">
          <div v-for="g in REPORT_FIELD_GROUPS" :key="g.key" class="rtd-group">
            <div class="rtd-group-title"><em>{{ g.key }}</em>{{ g.label }}</div>
            <el-checkbox v-for="f in dictOfGroup(g.key)" :key="f.key" class="rtd-field" :class="{ on: has(f.key) }" :model-value="has(f.key)" @change="toggleField(f.key)">
              <span class="rtd-field-name">{{ fieldLabelOf(f.key) }}</span>
              <el-tag v-if="f.required" type="danger" effect="plain" size="small" class="rtd-req">必填</el-tag>
            </el-checkbox>
          </div>
        </div>
      </aside>

      <!-- 中：画布 -->
      <section class="rtd-pane rtd-canvas">
        <div class="rtd-pane-head">
          <b>报告内容</b>
          <span>拖动不了就点上下箭头调整顺序 · 共 {{ activeSections.length }} 个分组 / {{ totalFields }} 个字段</span>
        </div>
        <div class="rtd-pane-body">
          <el-empty v-if="!activeSections.length" description="从左侧字段字典勾选字段" :image-size="60" />
          <div v-for="s in activeSections" :key="s.key" class="rtd-block">
            <div class="rtd-block-head">
              <em>{{ s.key }}</em>
              <el-input v-model="s.title" size="small" class="rtd-block-title" :aria-label="`${s.key} 组标题`" placeholder="分组标题" />
              <span class="rtd-block-count">{{ s.fields.length }}</span>
              <el-button link type="danger" size="small" :aria-label="`清空 ${s.title} 字段`" @click="clearSection(s)">清空</el-button>
            </div>
            <div v-for="(k, i) in s.fields" :key="k" class="rtd-item" :data-section-key="s.key" :data-field-key="k">
              <span class="rtd-item-name">{{ fieldLabelOf(k) }}</span>
              <el-tag v-if="isRequired(k)" type="danger" effect="plain" size="small" class="rtd-req">必填</el-tag>
              <span class="rtd-item-ops">
                <el-button link size="small" :icon="ArrowUp" data-action="up" :aria-label="`上移 ${fieldLabelOf(k)}`" :disabled="i === 0" @click="move(s, i, -1)" />
                <el-button link size="small" :icon="ArrowDown" data-action="down" :aria-label="`下移 ${fieldLabelOf(k)}`" :disabled="i === s.fields.length - 1" @click="move(s, i, 1)" />
                <el-button link type="danger" size="small" :icon="Close" data-action="remove" :aria-label="`移除 ${fieldLabelOf(k)}`" @click="removeField(s, i)" />
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- 右：属性 + 校验 -->
      <aside class="rtd-pane rtd-props">
        <div class="rtd-pane-head"><b>模板属性</b></div>
        <div class="rtd-pane-body">
          <el-form label-position="top" size="small">
            <el-form-item label="模板名称"><el-input v-model="draft.name" /></el-form-item>
            <el-form-item label="适用事件类型">
              <el-select v-model="draft.eventType" style="width:100%">
                <el-option v-for="t in safetyTypeOptions.filter(x => x !== 'DSUR')" :key="t" :label="t" :value="t" />
              </el-select>
            </el-form-item>
            <el-form-item label="适用范围"><el-input v-model="draft.scope" /></el-form-item>
            <el-divider content-position="left">版式</el-divider>
            <el-form-item label="报告标题"><el-input v-model="draft.header.title" /></el-form-item>
            <el-form-item label="出具机构"><el-input v-model="draft.header.org" /></el-form-item>
            <el-form-item label="副标题 / 依据"><el-input v-model="draft.header.subtitle" /></el-form-item>
            <el-form-item label="页脚声明"><el-input v-model="draft.footer.statement" type="textarea" :rows="3" /></el-form-item>
            <el-form-item label="落款"><el-input v-model="draft.footer.signOff" /></el-form-item>
          </el-form>

          <div class="rtd-check" :class="missing.length ? 'is-bad' : 'is-ok'">
            <el-icon><component :is="missing.length ? Close : Check" /></el-icon>
            <div>
              <b v-if="!missing.length">法规必填字段已齐全，可以发布</b>
              <b v-else>还缺 {{ missing.length }} 项法规必填字段，无法发布</b>
              <span v-if="missing.length">{{ missing.map(fieldLabelOf).join('、') }}</span>
              <span v-else>版本将由 {{ template?.version || 'V0.1' }} 递增为 {{ bumpTemplateVersion(template?.version || 'V0.1') }}</span>
            </div>
          </div>
        </div>
      </aside>

      <!-- 下：实时预览 -->
      <section class="rtd-preview">
        <div class="rtd-pane-head">
          <b>实时预览</b>
          <el-select v-model="previewRecordId" size="small" style="width:260px">
            <el-option v-for="r in previewCandidates" :key="r.id" :label="`${r.eventNo} · ${r.subjectName}`" :value="r.id" />
          </el-select>
          <el-button link size="small" :icon="showPreview ? Close : View" @click="showPreview = !showPreview">
            {{ showPreview ? '收起' : '展开' }}
          </el-button>
        </div>
        <div v-show="showPreview" class="rtd-preview-body">
          <ReportPreview
            v-if="previewRecord"
            :record="previewRecord"
            :fields="previewFields"
            :header="draft.header"
            :footer="draft.footer"
          />
          <el-empty v-else :description="previewAllowed ? '当前项目该事件类型下暂无可预览的事件' : '当前项目或角色不可预览安全事件'" :image-size="60" />
        </div>
      </section>
    </div>

    <footer class="rtd-page-footer">
      <span class="rtd-foot-note">
        <el-icon><Document /></el-icon>
        字段只能从字段字典选择，模板不能自定义字段值 —— 这是报告与业务属性始终对得上的前提
      </span>
      <el-button @click="emit('close')">取消</el-button>
      <el-button :icon="Refresh" @click="saveDraft">保存草稿</el-button>
      <el-button type="primary" :disabled="!canPublish" :icon="Check" @click="publish">保存并发布</el-button>
    </footer>
  </PageFrame>
</template>

<style scoped>
.rtd-page { height: 100%; overflow: auto; }
.rtd-page-footer { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
.rtd-page-footer .rtd-foot-note { margin-right: auto; }
.rtd {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr) 296px;
  /* ⚠️ 预览行必须给**固定上限**：写成 auto 时预览内容会把整行撑开，
     上面三栏的 1fr 被挤成 0 —— 表现就是「打开设计器只看到预览」。 */
  grid-template-rows: minmax(0, 1fr) minmax(0, 30vh);
  gap: 10px;
  flex: 1 1 auto;
  min-height: 0;
}
.rtd-pane {
  display: flex; flex-direction: column; min-height: 0;
  border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); overflow: hidden;
}
.rtd-pane-head {
  display: flex; align-items: center; gap: 8px; flex: 0 0 auto;
  padding: 7px 10px; border-bottom: 1px solid #f1f1f2; background: #f7f7f8;
}
.rtd-pane-head b { font-size: var(--ctms-fs-body); font-weight: 500; color: var(--ctms-text-1); }
.rtd-pane-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.rtd-pane-body { flex: 1; min-height: 0; overflow: auto; padding: 8px 10px; }

.rtd-group + .rtd-group { margin-top: 10px; }
.rtd-group-title { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: var(--ctms-fs-aux); font-weight: 500; color: var(--ctms-text-2); }
.rtd-group-title em {
  font-style: normal; font-size: var(--ctms-fs-aux);
  width: 15px; height: 15px; line-height: var(--ctms-lh-aux); text-align: center;
  border-radius: var(--ctms-radius); background: #eef0f2; color: var(--ctms-text-2);
}
.rtd-field { display: flex; align-items: center; width: 100%; height: auto; margin-right: 0; padding: 2px 0 2px 4px; border-radius: var(--ctms-radius); cursor: pointer; }
.rtd-field :deep(.el-checkbox__label) { display: flex; align-items: center; flex: 1; min-width: 0; gap: 6px; }
.rtd-field:hover { background: #f6f9fc; }
.rtd-field.on { background: var(--ctms-primary-light); }
.rtd-field-name { flex: 1; min-width: 0; font-size: var(--ctms-fs-aux); color: var(--ctms-text-1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rtd-req { flex: 0 0 auto; height: 16px; padding: 0 4px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }

.rtd-block { border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); overflow: hidden; }
.rtd-block + .rtd-block { margin-top: 8px; }
.rtd-block-head { display: flex; align-items: center; gap: 7px; padding: 6px 9px; background: #f7f7f8; border-bottom: 1px solid #f1f1f2; }
.rtd-block-head em {
  font-style: normal; font-size: var(--ctms-fs-aux); font-weight: 500;
  width: 16px; height: 16px; line-height: var(--ctms-lh-aux); text-align: center;
  border-radius: var(--ctms-radius); background: var(--ctms-primary-light); color: var(--ctms-primary);
}
.rtd-block-title { flex: 1; min-width: 0; }
.rtd-block-count { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.rtd-item { display: flex; align-items: center; gap: 6px; padding: 4px 9px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-1); }
.rtd-item + .rtd-item { border-top: 1px solid #f7f7f7; }
.rtd-item-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rtd-item-ops { flex: 0 0 auto; display: flex; align-items: center; }
.rtd-item-ops :deep(.el-button + .el-button) { margin-left: 2px; }

.rtd-check { display: flex; gap: 8px; padding: 9px 10px; border-radius: var(--ctms-radius-card); font-size: var(--ctms-fs-aux); line-height: 1.6; }
.rtd-check.is-ok { background: #f6fcf2; border: 1px solid #cfe4ca; color: #3f8f14; }
.rtd-check.is-bad { background: #fff8f8; border: 1px solid #e8ccd4; color: #a94442; }
.rtd-check b { display: block; font-weight: 500; }
.rtd-check span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); opacity: .85; }
.rtd-check .el-icon { margin-top: 2px; flex: 0 0 auto; }

.rtd-preview { grid-column: 1 / -1; display: flex; flex-direction: column; min-height: 0; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); overflow: hidden; }
.rtd-preview-body { flex: 1; min-height: 0; overflow: auto; padding: 10px 12px; }
.rtd-preview-body :deep(.rp-body) { max-height: none; }

.rtd-foot-note { float: left; display: inline-flex; align-items: center; gap: 5px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); line-height: var(--ctms-lh-aux); }
@media (max-width: 1200px) {
  .rtd-page { overflow-y: auto; }
  .rtd { display: flex; flex-direction: column; flex: 0 0 auto; overflow: visible; }
  .rtd-pane { min-height: 280px; flex: 0 0 280px; }
  .rtd-preview { flex: 0 0 auto; min-height: 200px; }
  .rtd-foot-note { float: none; line-height: 1.5; margin-bottom: 8px; }
}
@media (min-width: 992px) and (max-width: 1200px) {
  .rtd { display: grid; grid-template-columns: minmax(210px, 260px) minmax(0, 1fr); grid-template-rows: minmax(320px, 45vh) minmax(320px, 40vh); }
  .rtd-pane { min-height: 0; }
  .rtd-preview { grid-column: auto; min-height: 0; }
}
@media (max-width: 767px) {
  .rtd-pane { min-height: 240px; flex-basis: 240px; }
  .rtd-pane-head { flex-wrap: wrap; }
  .rtd-item-name { white-space: normal; overflow-wrap: anywhere; }
}
</style>
