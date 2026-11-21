<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
/**
 * 文档权限配置 —— 单个文件/目录
 *
 * 三种权限（数据 / 文件 / 管理）各自选「角色」与「人员」。
 * 「沿用上级权限」= 删除本节点配置、继承最近一级已配置的上级目录；
 * 关掉它才进入独立配置。
 */
import { computed, reactive, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { DOC_PERM_TYPES, docPermRoles, docPermUsers } from '../../../data/documentPermissions.js'

const props = defineProps({
  modelValue: Boolean,
  available: Boolean,
  editable: Boolean,
  node: { type: Object, default: null },
  /** 本节点自己的配置（null = 未独立配置） */
  own: { type: Object, default: null },
  /** 继承来源：{ perm, from } 或 null */
  inherited: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'save'])

const clone = p => ({ users: [...(p?.users || [])], roles: [...(p?.roles || [])] })
const blank = () => ({ users: [], roles: [] })

const form = reactive({
  inherit: true,
  data: blank(),
  file: blank(),
  manage: blank()
})

const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })
let initialized = false
watch([() => props.modelValue, () => props.node?.id], ([visible]) => {
  if (!visible || !props.node || initialized) return
  initialized = true
  const own = props.own
  if (own) {
    Object.assign(form, { inherit: false, data: clone(own.data), file: clone(own.file), manage: clone(own.manage) })
  } else {
    const inh = props.inherited?.perm
    Object.assign(form, { inherit: true, data: clone(inh?.data), file: clone(inh?.file), manage: clone(inh?.manage) })
  }
  markBaseline()
}, { immediate: true })

/** 当前每类权限已选数量，给标题做个提示 */
function countOf(key) {
  return (form[key].roles.length || 0) + (form[key].users.length || 0)
}

const inheritFrom = computed(() => props.inherited?.from || '')

function submit() {
  if (!props.available || !props.editable) return
  if (form.inherit) {
    emit('save', { inherit: true })
  } else {
    emit('save', {
      inherit: false,
      perm: { data: clone(form.data), file: clone(form.file), manage: clone(form.manage) }
    })
  }
}
</script>

<template>
  <PageFrame kind="workspace" class="document-permission-page">
    <PageHeader title="文档权限配置"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回文档权限</PageBackButton></template></PageHeader>
    <template v-if="available && node">
    <el-alert v-if="!editable" title="当前为只读状态或上下文已变化，不能保存修改。" type="info" :closable="false" show-icon />
    <div v-if="node" class="dp-node">
      <div class="dp-node-name">
        <el-tag size="small" effect="plain" :type="node.nodeType === 'folder' ? 'warning' : 'info'">{{ node.nodeType === 'folder' ? '目录' : '文件' }}</el-tag>
        <b>{{ node.name }}</b>
      </div>
      <div class="dp-node-path">{{ node.path }}</div>
    </div>

    <div class="dp-inherit">
      <el-switch v-model="form.inherit" :disabled="!editable" inline-prompt active-text="继承" inactive-text="独立" />
      <span v-if="form.inherit">
        沿用上级权限
        <template v-if="inheritFrom">（继承自「{{ inheritFrom }}」）</template>
        <template v-else>（上级未配置，等于未授权）</template>
      </span>
      <span v-else>独立配置：覆盖上级权限，只对本节点（及其未单独配置的子级）生效</span>
    </div>

    <div class="dp-blocks">
      <div v-for="t in DOC_PERM_TYPES" :key="t.key" class="dp-block">
        <div class="dp-block-head">
          <b>{{ t.label }}</b>
          <span>{{ t.desc }}</span>
          <em>已选 {{ countOf(t.key) }}</em>
        </div>
        <el-form label-width="76px" class="dp-form">
          <el-form-item label="授权角色">
            <el-select v-model="form[t.key].roles" multiple filterable collapse-tags collapse-tags-tooltip :disabled="!editable || form.inherit" placeholder="选择角色" style="width:100%">
              <el-option v-for="r in docPermRoles" :key="r" :label="r" :value="r" />
            </el-select>
          </el-form-item>
          <el-form-item label="授权人员">
            <el-select v-model="form[t.key].users" multiple filterable collapse-tags collapse-tags-tooltip :disabled="!editable || form.inherit" placeholder="选择人员" style="width:100%">
              <el-option v-for="u in docPermUsers" :key="u.value" :label="u.label" :value="u.value" />
            </el-select>
          </el-form-item>
        </el-form>
      </div>
    </div>

    </template>
    <div class="document-permission-actions"><el-button @click="emit('update:modelValue', false)">返回</el-button><el-button v-if="available && editable && node" type="primary" @click="submit">保存</el-button></div>
    <el-empty v-if="!available || !node" description="节点不存在、标识不唯一或当前角色无权访问" />
  </PageFrame>
</template>

<style scoped>
.document-permission-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.document-permission-actions { display: flex; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .dp-inherit { flex-wrap: wrap; } }

.dp-node { padding: 10px 12px; border: 1px solid #e6e6e7; background: #f7f7f8; border-radius: 6px; }
.dp-node-name { display: flex; align-items: center; gap: 8px; }
.dp-node-name b { font-size: 14px; color: #24242d; }
.dp-node-path { margin-top: 4px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.dp-inherit { display: flex; align-items: center; gap: 10px; margin: 12px 0; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #50505b; }
.dp-blocks { display: flex; flex-direction: column; gap: 12px; }
.dp-block { border: 1px solid #e6e6e7; border-radius: 6px; padding: 10px 12px; }
.dp-block-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 6px; }
.dp-block-head b { font-size: 13px; color: #1a5fb4; font-weight: 600; }
.dp-block-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.dp-block-head em { margin-left: auto; font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #a0a3ab; }
.dp-form :deep(.el-form-item) { margin-bottom: 8px; }
.dp-form :deep(.el-form-item:last-child) { margin-bottom: 0; }
</style>
