<script setup>
import { computed, ref, watch } from 'vue'
import { Folder } from '@element-plus/icons-vue'

/**
 * 移动文件 / 文件夹 —— 目标目录选择
 *
 * 候选目录由父级算好（已剔除机构级只读目录、被移动节点自身及其子孙目录、
 * 以及原所在目录），本弹窗只负责选择与回传，不做数据判断。
 */
const props = defineProps({
  modelValue: Boolean,
  available: { type: Boolean, default: true },
  node: { type: Object, default: null },
  /** 候选目录树：[{ id, name, disabled, children }] */
  tree: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'save'])

const targetId = ref('')
const treeRef = ref(null)

const isFolder = computed(() => props.node?.nodeType === 'folder')
const title = computed(() => (isFolder.value ? '移动文件夹' : '移动文件'))
const currentName = computed(() => props.node?.name || '')

watch(() => props.modelValue, (visible) => {
  if (visible) {
    targetId.value = ''
    treeRef.value?.setCurrentKey(null)
  }
})

function close() { emit('update:modelValue', false) }
function pick(data) {
  if (!data || data.disabled) return
  targetId.value = data.id
}
function save() {
  if (!props.available || !targetId.value) return
  emit('save', targetId.value)
}
</script>

<template>
  <el-dialog :model-value="modelValue" :title="title" width="560px" @close="close">
    <el-alert v-if="!available" title="项目、角色或待移动记录已变化，请关闭后重新选择。" type="warning" :closable="false" show-icon />
    <div class="move-node-tip">
      将{{ isFolder ? '文件夹' : '文件' }}「<b>{{ currentName }}</b>」移动到：
    </div>
    <div class="move-node-tree">
      <el-tree
        ref="treeRef"
        :data="tree"
        node-key="id"
        :props="{ label: 'name', children: 'children', disabled: 'disabled' }"
        highlight-current
        default-expand-all
        :expand-on-click-node="false"
        @node-click="pick"
      >
        <template #default="{ data }">
          <div class="move-node-item" :class="{ disabled: data.disabled }">
            <el-icon><Folder /></el-icon>
            <span>{{ data.name }}</span>
            <span v-if="data.disabled" class="move-node-hint">不可选</span>
          </div>
        </template>
      </el-tree>
    </div>
    <div class="move-node-foot-note">
      仅可移动到本项目的目录；机构级公共资料为只读引用，不作为移动目标。
    </div>
    <template #footer>
      <el-button @click="close">取消</el-button>
      <el-button type="primary" :disabled="!available || !targetId" @click="save">确定移动</el-button>
    </template>
  </el-dialog>
</template>
