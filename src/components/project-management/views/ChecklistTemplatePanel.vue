<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 资料清单模板（独立菜单页）
 *
 * 原先是「立项资料」页里的一个按钮（弹抽屉），现提升为项目管理下的独立菜单。
 * 甲方需求：① 按项目类型设置不同文件清单 ② 自定义上传目录
 *
 * 设计要点：「自定义上传目录」= 清单里的「目录」列（category），
 * 不另开一套文件树 —— 目录是清单的一级分组，上传时按此归位。
 */
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { Plus, FolderAdd, CopyDocument, Check, Refresh } from '@element-plus/icons-vue'
import {
  projectTypeOptions,
  getChecklistItems,
  saveChecklistItems,
  copyChecklistFrom,
  newChecklistItem
} from '../../../data/projectTypeConfig.js'

const props = defineProps({ canEdit: { type: Boolean, default: true }, role: { type: String, default: '' } })
const type = ref(projectTypeOptions[0].value)
const subType = ref('')
const items = ref([])
const copyVisible = ref(false)
const copyFrom = ref({ type: '', subType: '' })
const { dirty, markBaseline } = useFormLeaveGuard(() => items.value, () => true, () => {})
const editorRole = ref(props.role)
const sourceSnapshot = ref('')
const sourceCurrent = computed(() => JSON.stringify(getChecklistItems(type.value, subType.value)) === sourceSnapshot.value)
const editable = computed(() => props.canEdit && props.role === editorRole.value && sourceCurrent.value)
watch(() => props.role, role => { if (!dirty.value) editorRole.value = role })
let mounted = true
onBeforeUnmount(() => { mounted = false })

async function confirmReplace(message) {
  if (!dirty.value) return true
  try { await ElMessageBox.confirm(message, '未保存的修改', { confirmButtonText: '放弃修改', cancelButtonText: '继续编辑', type: 'warning' }); return true } catch { return false }
}

const currentType = computed(() => projectTypeOptions.find(t => t.value === type.value) || projectTypeOptions[0])
const subTypes = computed(() => currentType.value.subTypes || [])

function load() {
  if (!subType.value) subType.value = subTypes.value[0] || ''
  items.value = getChecklistItems(type.value, subType.value).map(i => ({ ...i }))
  sourceSnapshot.value = JSON.stringify(getChecklistItems(type.value, subType.value))
  markBaseline()
}
onMounted(load)

async function changeType(value) {
  if (value === type.value) return
  if (dirty.value && !editable.value) return ElMessage.warning('权限或清单已变化，草稿已保留')
  const context = JSON.stringify([type.value, subType.value, items.value])
  if (!await confirmReplace('切换项目类型将放弃未保存的清单修改。') || !mounted || (dirty.value && !editable.value) || context !== JSON.stringify([type.value, subType.value, items.value])) return
  type.value = value; subType.value = ''; load()
}
async function changeSubType(value) {
  if (value === subType.value) return
  if (dirty.value && !editable.value) return ElMessage.warning('权限或清单已变化，草稿已保留')
  const context = JSON.stringify([type.value, subType.value, items.value])
  if (!await confirmReplace('切换子类型将放弃未保存的清单修改。') || !mounted || (dirty.value && !editable.value) || context !== JSON.stringify([type.value, subType.value, items.value])) return
  subType.value = value; load()
}

const dirs = computed(() => {
  const seen = []
  items.value.forEach(i => { if (!seen.includes(i.category)) seen.push(i.category) })
  return seen
})
const requiredCount = computed(() => items.value.filter(i => i.required && i.enabled !== false).length)
/** 材料评审阶段需上传的条目数 */
const reviewStageCount = computed(() => items.value.filter(i => i.reviewStage && i.enabled !== false).length)

function addItem() {
  if (!editable.value) return
  items.value.push(newChecklistItem(dirs.value[dirs.value.length - 1] || '其他资料'))
}
async function addDir() {
  if (!editable.value) return
  const context = JSON.stringify([type.value, subType.value, items.value])
  try {
    const { value } = await ElMessageBox.prompt('输入新目录名称（一级目录）', '新增目录', {
      confirmButtonText: '确定', cancelButtonText: '取消', inputPlaceholder: '如：其他资料 / 安全性资料'
    })
    if (!mounted || !editable.value || context !== JSON.stringify([type.value, subType.value, items.value])) return ElMessage.warning('权限或清单已变化，请重新添加目录')
    const name = String(value || '').trim()
    if (!name) return ElMessage.warning('目录名称不能为空')
    if (dirs.value.includes(name)) return ElMessage.warning('该目录已存在')
    items.value.push({ ...newChecklistItem(name), name: '' })
    ElMessage.success(`已新增目录「${name}」，请在下方填写文件名称`)
  } catch (e) { /* 取消 */ }
}
function removeItem(i) { if (editable.value) items.value.splice(i, 1) }
function move(i, delta) {
  if (!editable.value) return
  const j = i + delta
  if (j < 0 || j >= items.value.length) return
  const [x] = items.value.splice(i, 1)
  items.value.splice(j, 0, x)
}
function save() {
  if (!editable.value) return ElMessage.warning('权限或清单已变化，无法保存；草稿已保留')
  if (items.value.some(i => !String(i.name || '').trim())) return ElMessage.warning('存在未填写文件名称的条目')
  saveChecklistItems(type.value, subType.value, items.value)
  sourceSnapshot.value = JSON.stringify(getChecklistItems(type.value, subType.value))
  markBaseline()
  ElMessage.success('清单已保存，对新建的该类型项目生效')
}
async function reset() {
  if (!editable.value) return
  const context = JSON.stringify([type.value, subType.value, items.value])
  if (await confirmReplace('还原将放弃未保存的清单修改。') && mounted && editable.value && context === JSON.stringify([type.value, subType.value, items.value])) { load(); ElMessage.info('已还原为上次保存的内容') }
}
function openCopy() {
  if (!editable.value) return
  copyFrom.value = { type: type.value, subType: subType.value }
  copyVisible.value = true
}
const copySubTypes = computed(() => projectTypeOptions.find(option => option.value === copyFrom.value.type)?.subTypes || [])
const copySourceValid = computed(() => copySubTypes.value.includes(copyFrom.value.subType))
function changeCopyType(value) {
  copyFrom.value.type = value
  copyFrom.value.subType = copySubTypes.value[0] || ''
}
async function doCopy() {
  if (!editable.value) return
  if (!copySourceValid.value) return ElMessage.warning('请选择有效的来源项目类型和子类型')
  const context = JSON.stringify([type.value, subType.value, items.value, copyFrom.value])
  try { await ElMessageBox.confirm('复制将覆盖当前类型已保存的清单及未保存的修改。', '确认复制', { confirmButtonText: '复制', cancelButtonText: '取消', type: 'warning' }) } catch { return }
  if (!mounted || !editable.value || !copyVisible.value || !copySourceValid.value || context !== JSON.stringify([type.value, subType.value, items.value, copyFrom.value])) return ElMessage.warning('权限、清单或选择已变化，请重新操作')
  const n = copyChecklistFrom(copyFrom.value.type, copyFrom.value.subType, type.value, subType.value)
  copyVisible.value = false
  load()
  ElMessage.success(`已从「${copyFrom.value.type} / ${copyFrom.value.subType}」复制 ${n} 个条目`)
}
</script>

<template>
  <div class="startup-page">
    <div class="page-header">
      <div class="page-title">
        <span class="breadcrumb"><span>项目管理</span><span class="sep">/</span><span class="current">资料清单模板</span></span>
        <h2>资料清单模板</h2>
        <p class="page-desc">按项目类型维护目录与文件清单 · 保存后对新建的该类型项目生效</p>
      </div>
      <div v-if="canEdit" class="page-actions">
        <el-button :icon="Refresh" :disabled="!dirty || !editable" @click="reset">还原</el-button>
        <el-button type="primary" :icon="Check" :disabled="!dirty || !editable" @click="save">保存</el-button>
      </div>
    </div>

    <div class="ct-bar">
      <span class="ct-label">项目类型</span>
      <el-select :model-value="type" style="width:210px" @change="changeType">
        <el-option v-for="t in projectTypeOptions" :key="t.value" :label="t.label" :value="t.value" />
      </el-select>
      <span class="ct-label">子类型</span>
      <el-select :model-value="subType" style="width:230px" @change="changeSubType">
        <el-option v-for="s in subTypes" :key="s" :label="s" :value="s" />
      </el-select>
      <span class="ct-stat">目录 {{ dirs.length }} 个 · 文件 {{ items.length }} 项 · 必备 {{ requiredCount }} 项 · 材料评审阶段 {{ reviewStageCount }} 项</span>
      <span style="margin-left:auto"></span>
      <el-button v-if="canEdit" size="small" :disabled="!editable" :icon="CopyDocument" @click="openCopy">从其他类型复制</el-button>
      <el-button v-if="canEdit" size="small" :disabled="!editable" :icon="Plus" @click="addItem">新增条目</el-button>
      <el-button v-if="canEdit" size="small" :disabled="!editable" :icon="FolderAdd" @click="addDir">新增目录</el-button>
    </div>

    <div class="ct-tip">
      <p v-if="!editable">{{ dirty ? '角色、权限或已保存清单已变化，草稿已保留；恢复原上下文后可继续。' : '当前为只读查看。' }}</p>
      「目录」即自定义上传目录；上传时按目录归位，项目资料目录结构随之生成 —— 不另开一套文件树，避免两处数据打架。<br>
      <b>「材料评审阶段」</b>勾选后，该项目类型在<b>材料评审</b>阶段的上传界面会列出该文档（必填项会标为必传）。
    </div>

    <div class="file-section">
      <TableScrollRegion label="资料清单模板">
      <el-table data-ctms-table-id="0e1df2aa-1" :data="items" border stripe size="small" class="project-display-table" max-height="560">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column label="目录" width="180">
          <template #default="s">
            <el-select v-model="s.row.category" :disabled="!editable" size="small" filterable allow-create style="width:100%">
              <el-option v-for="d in dirs" :key="d" :label="d" :value="d" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="文件名称" width="320" fixed="left">
          <template #default="s">
            <el-input v-model="s.row.name" :disabled="!editable" size="small" placeholder="二级文件名称" />
          </template>
        </el-table-column>
        <el-table-column label="必填" width="76" align="center" fixed="right">
          <template #default="s"><el-checkbox v-model="s.row.required" :disabled="!editable" /></template>
        </el-table-column>
        <el-table-column label="材料评审阶段" width="120" align="center" fixed="right">
          <template #default="s">
            <el-checkbox v-model="s.row.reviewStage" :disabled="!editable" />
          </template>
        </el-table-column>
        <el-table-column label="启用" width="80" align="center" fixed="right">
          <template #default="s"><el-checkbox v-model="s.row.enabled" :disabled="!editable" /></template>
        </el-table-column>
        <el-table-column label="排序" width="106" align="center" fixed="right">
          <template #default="s">
            <el-button v-if="canEdit" :disabled="!editable" link size="small" @click="move(s.$index, -1)">上移</el-button>
            <el-button v-if="canEdit" :disabled="!editable" link size="small" @click="move(s.$index, 1)">下移</el-button>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" align="center" fixed="right">
          <template #default="s">
            <el-button type="primary" text v-if="canEdit" :disabled="!editable"   size="small" @click="removeItem(s.$index)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    <el-dialog v-model="copyVisible" title="从其他类型复制清单" width="520px" append-to-body>
      <div class="ct-copy">
        <div><span>源项目类型</span>
          <el-select :model-value="copyFrom.type" aria-label="源项目类型" class="ct-copy-select" @update:model-value="changeCopyType">
            <el-option v-for="t in projectTypeOptions" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </div>
        <div><span>源子类型</span>
          <el-select v-model="copyFrom.subType" aria-label="源子类型" class="ct-copy-select">
            <el-option v-for="s in copySubTypes" :key="s" :label="s" :value="s" />
          </el-select>
        </div>
        <div class="ct-copy-tip">将覆盖当前「{{ type }} / {{ subType }}」的清单</div>
      </div>
      <template #footer>
        <el-button @click="copyVisible = false">取消</el-button>
        <el-button type="primary" :disabled="!editable || !copySourceValid" @click="doCopy">复制</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.startup-page { display: flex; flex-direction: column; gap: 14px; padding: 16px; min-height: 100%; }
.page-header { display: flex; align-items: flex-start; justify-content: space-between; background: #fff; border-radius: 8px; padding: 20px 24px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.breadcrumb { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #898C95; margin-bottom: 6px; }
.breadcrumb .sep { color: #b4b7be; }
.breadcrumb .current { color: #0066f2; }
.page-title h2 { font-size: var(--ctms-fs-page-title); font-weight: 600; margin: 0 0 4px; color: var(--ctms-text-1); }
.page-desc { font-size: 13px; color: #898C95; margin: 0; }
.page-actions { display: flex; gap: 10px; }
.ct-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; background: #fff; border-radius: 8px; padding: 14px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.ct-label { font-size: 12.5px; color: #898C95; }
.ct-stat { font-size: 12px; color: #50505b; background: #f1f1f2; padding: 4px 10px; border-radius: 5px; }
.ct-tip { font-size: 12px; color: #898c95; padding: 0 4px; }
.file-section { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.ct-copy { display: flex; flex-direction: column; gap: 12px; }
.ct-copy > div { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: #50505b; }
.ct-copy > div > span:first-child { width: 80px; }
.ct-copy-select { width: 220px; max-width: 100%; min-width: 0; }
@media (max-width: 767px) { .ct-copy > div:not(.ct-copy-tip) { align-items: stretch; flex-direction: column; } .ct-copy-select { width: 100%; } }
.ct-copy-tip { font-size: 12px; color: #b8801f; }
</style>
