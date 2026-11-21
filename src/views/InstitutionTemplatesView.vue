<script setup>
import PageBackButton from '../components/common/PageBackButton.vue'
import TableRowActions from '../components/common/TableRowActions.js'
import DemoScopeBadge from '../components/common/DemoScopeBadge.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import FormRenderer from '../components/common/FormRenderer.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
import { templateSnapshots, compareTemplateFields, fieldsNotAdopted } from '../data/templateProvenanceDemo.js'

const route = useRoute(), router = useRouter()
const missing = computed(() => route.query.missing === '1')
const missingInstitution = computed(() => route.query.missingInstitution === '1')
const preview = computed(() => typeof route.query.preview === 'string' ? route.query.preview : '')
const snapshots = { source: templateSnapshots['system:v1.0'], latest: templateSnapshots['system:v1.1'], institution: templateSnapshots['institution:v1.0'], project: templateSnapshots['project:v1.0'] }
const current = computed(() => snapshots[preview.value] || null)
const typeLabel = { input: '单行文本', select: '下拉选择', date: '日期' }
const differences = computed(() => missing.value || missingInstitution.value ? null : compareTemplateFields(snapshots.source, snapshots.institution))
const notAdopted = computed(() => fieldsNotAdopted(snapshots.project, snapshots.latest))
function flags() { return { ...(missing.value ? { missing: '1' } : {}), ...(missingInstitution.value ? { missingInstitution: '1' } : {}) } }
function setMissing(value) { router.replace({ path: '/institution-templates', query: { ...route.query, missing: value ? '1' : undefined } }) }
function setMissingInstitution(value) { router.replace({ path: '/institution-templates', query: { ...route.query, missingInstitution: value ? '1' : undefined } }) }
function open(value, from = '') { router.push({ path: '/institution-templates', query: { ...flags(), preview: value, ...(from ? { from } : {}) } }) }
function back() {
  const from = route.query.from
  const query = { ...flags(), ...(from === 'project' ? { preview: 'project' } : from === 'institution-project' ? { preview: 'institution', from: 'project' } : from === 'institution' ? { preview: 'institution' } : {}) }
  const target = router.resolve({ path: '/institution-templates', query }).fullPath
  if (window.history.state?.back === target) router.back()
  else router.replace({ path: '/institution-templates', query })
}
</script>

<template>
  <div class="template-scroll ctms-framed-route"><PageFrame>
    <PageHeader :title="!preview ? '机构表单模板' : preview === 'compare' ? '机构 v1.0 与引用版对比' : current ? `${current.level} ${current.version} · 立项资料登记表` : '模板预览'">
      <template #description><DemoScopeBadge label="固定快照 · 只读" />模拟模板 · 只读。此页面仅展示固定快照，不提供编辑、发布或继承功能。</template>
      <template #back v-if="preview"><PageBackButton @click="back">{{ route.query.from ? '返回上一级' : '返回模板列表' }}</PageBackButton></template>
    </PageHeader>
    <template v-if="!preview">
      <div class="ctms-surface template-toolbar"><div><strong>立项资料登记表</strong><p>机构当前版本引用固定的系统版本。</p></div><div class="template-toggle"><span>演示系统来源缺失</span><el-switch :model-value="missing" aria-label="演示来源缺失" @update:model-value="setMissing" /></div><div class="template-toggle"><span>演示机构来源缺失</span><el-switch :model-value="missingInstitution" aria-label="演示机构来源缺失" @update:model-value="setMissingInstitution" /></div></div>
      <el-alert v-if="missing" title="引用版本未找到：系统 v1.0" type="warning" :closable="false" show-icon /><el-alert v-if="missingInstitution" title="项目引用版本未找到：机构 v1.0" type="warning" :closable="false" show-icon />
      <div class="ctms-surface template-list"><TableScrollRegion class="template-table" label="机构表单模板表"><el-table data-ctms-table-id="institution-template-v1" :data="[1]" class="project-display-table">
        <el-table-column label="模板名称" min-width="180"><template #default>立项资料登记表</template></el-table-column><el-table-column label="机构当前版本" min-width="140"><template #default>机构 v1.0</template></el-table-column><el-table-column label="引用系统版本" min-width="150"><template #default>系统 v1.0 <span v-if="missing" class="template-warning">（未找到）</span></template></el-table-column><el-table-column label="系统最新版本" min-width="140"><template #default>系统 v1.1</template></el-table-column><el-table-column label="项目当前版本" min-width="150"><template #default>项目 v1.0</template></el-table-column><el-table-column label="操作" width="350" fixed="right"><template #default><TableRowActions><el-button type="primary" text @click="open('project')">查看项目版本</el-button><el-button type="primary" text @click="open('source')">查看来源</el-button><el-button type="primary" text @click="open('institution')">查看机构版本</el-button><el-button type="primary" text @click="open('latest')">查看系统最新版</el-button></TableRowActions></template></el-table-column>
      </el-table></TableScrollRegion>
      <div class="template-mobile"><strong>立项资料登记表</strong><p>机构当前版本：机构 v1.0</p><p>引用系统版本：系统 v1.0 <span v-if="missing" class="template-warning">（未找到）</span></p><p>系统最新版本：系统 v1.1</p><p>项目当前版本：项目 v1.0（CTMS-2026-001）</p><div><TableRowActions><el-button link type="primary" @click="open('project')">查看项目版本</el-button><el-button link type="primary" @click="open('source')">查看来源</el-button><el-button link type="primary" @click="open('institution')">查看机构版本</el-button><el-button link type="primary" @click="open('latest')">查看系统最新版</el-button></TableRowActions></div></div></div>
    </template>
    <template v-else-if="preview === 'compare'">
      <el-empty v-if="missing || missingInstitution" :description="missingInstitution ? '机构 v1.0 未找到，无法比较' : '引用版本未找到，无法比较'" />
      <section v-else class="ctms-surface template-panel"><h2>机构 v1.0 与系统 v1.0 的差异</h2><ul class="template-differences"><li v-for="item in differences" :key="item.key">{{ item.description }}</li></ul><p>仅比较此演示快照；系统 v1.1 不参与本次对比。</p></section>
    </template>
    <template v-else-if="current">
      <el-empty v-if="preview === 'source' && missingInstitution && (route.query.from === 'institution' || route.query.from === 'institution-project')" description="机构 v1.0 未找到，无法沿引用链查看系统来源" /><el-empty v-else-if="preview === 'source' && missing" description="引用版本未找到，无法打开系统 v1.0" /><el-empty v-else-if="preview === 'institution' && missingInstitution" description="项目引用的机构 v1.0 未找到，无法打开" />
      <section v-else class="ctms-surface template-panel"><div class="template-panel-head"><div><h2>{{ current.level }} {{ current.version }} · 字段</h2><p v-if="preview === 'project'">CTMS-2026-001 项目 v1.0 固定引用机构 v1.0。<span v-if="missingInstitution" class="template-warning">机构 v1.0 未找到，无法查看机构来源。</span></p><p v-else-if="preview === 'latest'">系统最新版本为 v1.1，机构当前仍引用系统 v1.0。</p><p v-else-if="preview === 'institution'">机构 v1.0 引用系统 v1.0。<span v-if="missing" class="template-warning">引用版本未找到，无法比较。</span></p></div><div><el-button v-if="preview === 'project'" @click="open('institution', 'project')">查看机构来源</el-button><el-button v-if="preview === 'institution'" @click="open('source', route.query.from === 'project' ? 'institution-project' : 'institution')">查看系统来源</el-button><el-button v-if="preview === 'institution'" @click="open('compare', route.query.from === 'project' ? 'institution-project' : 'institution')">与引用版对比</el-button></div></div>
        <div class="template-field-list" role="table" aria-label="模板字段"><div class="template-field" role="row" v-for="f in current.schema.fields" :key="f.prop"><strong role="cell">{{ f.label }}</strong><span role="cell">{{ typeLabel[f.type] || f.type }}</span><span role="cell">{{ f.required ? '必填' : '选填' }}</span></div></div>
        <p v-if="preview === 'project'" class="template-newer">系统最新 v1.1 新增：{{ notAdopted.map(f => f.label).join('、') || '无新增字段' }}；项目 v1.0 尚未采用，现用字段不自动变化。</p><h2 class="template-preview-title">表单只读预览</h2><FormRenderer :schema="current.schema" :model-value="{}" readonly />
      </section>
    </template>
    <el-empty v-else description="无法定位该模板版本"><el-button @click="back">返回模板列表</el-button></el-empty>
  </PageFrame></div>
</template>

<style scoped>
.template-scroll { height: 100%; min-height: 0; overflow: auto; }.template-toolbar { padding: 16px; display: flex; justify-content: space-between; flex-wrap: wrap; align-items: center; gap: 12px; }.template-toolbar p,.template-panel p { color: var(--ctms-text-2); font-size: 12px; line-height: 1.6; }.template-toggle { display: flex; align-items: center; gap: 10px; }.template-list { min-width: 0; overflow: hidden; }.template-mobile { display: none; }.template-warning { color: var(--el-color-warning-dark-2); }.template-panel { padding: var(--space-4); }.template-panel h2 { margin: 0 0 var(--space-3); font-size: var(--ctms-fs-section-title); line-height: 24px; }.template-panel-head { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; }.template-field-list { border: 1px solid var(--ctms-border); border-radius: var(--radius-md); }.template-field { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 10px; padding: 10px 12px; }.template-field + .template-field { border-top: 1px solid var(--ctms-border); }.template-field span { color: var(--ctms-text-2); }.template-panel .template-preview-title { margin-top: var(--space-5); }.template-differences { line-height: 1.8; padding-left: 20px; }
@media (max-width: 767px) { .template-table { display: none; }.template-mobile { display: block; padding: 16px; }.template-mobile p { color: var(--ctms-text-2); font-size: 12px; }.template-mobile > div { display: flex; flex-wrap: wrap; gap: 8px; }.template-mobile :deep(.el-button) { margin: 0; }.template-panel { padding: 16px; }.template-field { grid-template-columns: 1fr; gap: 4px; } }
</style>
