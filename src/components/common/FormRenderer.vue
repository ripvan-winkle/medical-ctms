<script setup>
/**
 * 低代码表单渲染器
 *
 * 按 `formSchema` 的字段列表渲染 Element Plus 组件；schema 是纯 JSON，
 * 渲染器只依赖 Vue3 + EP ⇒ 可直接拷到正式项目（ctms-client）。
 *
 * 与设计器（FormDesigner）配套：设计器产出 schema，这里消费 schema。
 */
import { computed, ref, watch } from 'vue'

const props = defineProps({
  schema: { type: Object, required: true },
  modelValue: { type: Object, default: () => ({}) },
  readonly: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue'])

const local = ref({ ...(props.modelValue || {}) })
watch(() => props.modelValue, v => { local.value = { ...(v || {}) } }, { deep: true })

const cols = computed(() => Math.max(1, Number(props.schema?.layout?.columns) || 2))
const labelWidth = computed(() => `${Number(props.schema?.layout?.labelWidth) || 120}px`)
const labelPosition = computed(() => props.schema?.layout?.labelPosition || 'right')

function spanOf(f) {
  return Math.min(Math.max(1, Number(f.span) || 1), cols.value)
}

function setVal(prop, val) {
  local.value = { ...local.value, [prop]: val }
  emit('update:modelValue', local.value)
}

function optionsOf(f) {
  return Array.isArray(f.options) ? f.options : []
}
</script>

<template>
  <el-form :label-width="labelWidth" :label-position="labelPosition" class="ctms-form-renderer" :disabled="readonly">
    <div class="fr-grid" :style="{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }">
      <template v-for="f in schema.fields" :key="f.id">
        <div v-if="f.type === 'divider'" class="fr-divider" :style="{ gridColumn: `span ${cols}` }">
          {{ f.label || '分组标题' }}
        </div>
        <el-form-item
          v-else
          :label="f.label"
          :required="f.required"
          :style="{ gridColumn: `span ${spanOf(f)}` }"
        >
          <el-input
            v-if="f.type === 'input'"
            :model-value="local[f.prop]"
            :placeholder="f.placeholder"
            @update:model-value="v => setVal(f.prop, v)"
          />
          <el-input
            v-else-if="f.type === 'textarea'"
            type="textarea"
            :rows="3"
            :model-value="local[f.prop]"
            :placeholder="f.placeholder"
            @update:model-value="v => setVal(f.prop, v)"
          />
          <el-input-number
            v-else-if="f.type === 'number'"
            :model-value="local[f.prop]"
            :min="0"
            style="width:100%"
            @update:model-value="v => setVal(f.prop, v)"
          />
          <el-select
            v-else-if="f.type === 'select'"
            :model-value="local[f.prop]"
            clearable
            style="width:100%"
            :placeholder="f.placeholder || '请选择'"
            @update:model-value="v => setVal(f.prop, v)"
          >
            <el-option v-for="o in optionsOf(f)" :key="o" :label="o" :value="o" />
          </el-select>
          <el-radio-group
            v-else-if="f.type === 'radio'"
            :model-value="local[f.prop]"
            @update:model-value="v => setVal(f.prop, v)"
          >
            <el-radio v-for="o in optionsOf(f)" :key="o" :value="o">{{ o }}</el-radio>
          </el-radio-group>
          <el-checkbox-group
            v-else-if="f.type === 'checkbox'"
            :model-value="local[f.prop] || []"
            @update:model-value="v => setVal(f.prop, v)"
          >
            <el-checkbox v-for="o in optionsOf(f)" :key="o" :value="o">{{ o }}</el-checkbox>
          </el-checkbox-group>
          <el-date-picker
            v-else-if="f.type === 'date'"
            :model-value="local[f.prop]"
            type="date"
            value-format="YYYY-MM-DD"
            style="width:100%"
            @update:model-value="v => setVal(f.prop, v)"
          />
          <el-switch
            v-else-if="f.type === 'switch'"
            :model-value="local[f.prop]"
            @update:model-value="v => setVal(f.prop, v)"
          />
          <div v-else-if="f.type === 'upload'" class="fr-upload">
            <div class="fr-upload-actions">
              <el-upload :auto-upload="false" :show-file-list="false" :disabled="readonly" :on-change="file => setVal(f.prop, file.name)">
                <el-button size="small" :disabled="readonly" :aria-label="`选择${f.label || '附件'}文件`">选择文件</el-button>
              </el-upload>
              <span class="fr-filename">{{ local[f.prop] || '未选择文件' }}</span>
              <el-button v-if="local[f.prop] && !readonly" size="small" link type="primary" :aria-label="`清除${f.label || '附件'}文件名`" @click="setVal(f.prop, '')">清除</el-button>
            </div>
            <span class="fr-upload-note">仅记录文件名，文件内容不会上传或保存。</span>
          </div>
          <span v-else class="fr-unknown">未知字段类型：{{ f.type }}</span>
        </el-form-item>
      </template>
    </div>

    <el-empty v-if="!schema.fields?.length" description="该表单还没有字段，请到「表单设计」里添加" :image-size="60" />
  </el-form>
</template>

<style scoped>
.fr-grid { display: grid; gap: 0 16px; }
.fr-divider {
  margin: 4px 0 12px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--ctms-border-light);
  font-size: 13px;
  font-weight: 600;
  color: var(--ctms-text-1);
}
.fr-upload { min-width: 0; font-size: 12px; color: var(--ctms-text-3); }
.fr-upload-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.fr-filename { min-width: 0; overflow-wrap: anywhere; }
.fr-upload-note { display: block; line-height: 1.5; margin-top: 4px; }
.fr-unknown { font-size: 12px; color: var(--ctms-danger); }
@media (max-width: 767px) {
  .fr-grid { grid-template-columns: minmax(0, 1fr) !important; }
  .fr-grid > * { grid-column: 1 / -1 !important; min-width: 0; }
  .ctms-form-renderer :deep(.el-form-item) { display: block; }
  .ctms-form-renderer :deep(.el-form-item__label) { width: 100% !important; justify-content: flex-start; text-align: left; }
  .ctms-form-renderer :deep(.el-form-item__content) { margin-left: 0 !important; min-width: 0; }
  .ctms-form-renderer :deep(.el-radio),
  .ctms-form-renderer :deep(.el-checkbox) { max-width: 100%; height: auto; white-space: normal; align-items: flex-start; }
  .ctms-form-renderer :deep(.el-radio__label),
  .ctms-form-renderer :deep(.el-checkbox__label) { min-width: 0; white-space: normal; overflow-wrap: anywhere; line-height: 1.5; }
}
</style>
