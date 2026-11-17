<script setup>
/**
 * 电子签名展示块（2026-10-27）
 *
 * 签名不能"弹窗关掉就没了"—— 必须落在业务记录上，审计要能一眼看到
 * 「谁、什么身份、什么含义、什么时候签的、用什么方式认证的」。
 */
import { computed } from 'vue'
import { Stamp } from '@element-plus/icons-vue'
import { signaturesOf } from '../../data/signature.js'

const props = defineProps({
  /** 业务对象类型，与 SignatureDialog 的 target 一致 */
  target: { type: String, default: '' },
  targetId: { type: [String, Number], default: '' }
})

const list = computed(() => signaturesOf(props.target, props.targetId))
</script>

<template>
  <div v-if="list.length" class="sig-block">
    <div class="sig-block-title">电子签名</div>
    <div v-for="s in list" :key="s.id" class="sig-item">
      <el-icon class="sig-item-icon"><Stamp /></el-icon>
      <div class="sig-item-main">
        <b>{{ s.userName }}</b>
        <em v-if="s.role">（{{ s.role }}）</em>
        <span class="sig-item-meaning">{{ s.meaning }}</span>
        <span v-if="s.reason" class="sig-item-reason">{{ s.reason }}</span>
      </div>
      <div class="sig-item-meta">
        <span>{{ s.signedAt }}</span>
        <el-tag size="small" effect="plain" type="info">{{ s.authMethod }}</el-tag>
        <el-tooltip :content="s.contentHash" placement="top" :show-after="200">
          <span class="sig-hash">内容哈希</span>
        </el-tooltip>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sig-block {
  margin-top: 12px; padding: 10px 12px;
  border: 1px solid #e6e6e7; border-radius: 6px; background: #fafbfc;
}
.sig-block-title {
  font-size: 12px; font-weight: 600; color: #3c4450;
  padding-left: 8px; border-left: 3px solid #2e7d32; margin-bottom: 8px;
}
.sig-item {
  display: flex; align-items: flex-start; gap: 8px;
  padding: 6px 0; border-top: 1px dashed #eceef2; font-size: 12.5px;
}
.sig-item:first-of-type { border-top: none; }
.sig-item-icon { color: #2e7d32; margin-top: 2px; flex: none; }
.sig-item-main { flex: 1; min-width: 0; color: #24242d; }
.sig-item-main b { font-weight: 600; }
.sig-item-main em { font-style: normal; color: #898c95; }
.sig-item-meaning {
  display: inline-block; margin-left: 8px; padding: 1px 8px;
  border-radius: 10px; background: #eef7ee; color: #2e7d32; font-size: 11.5px;
}
.sig-item-reason { display: block; margin-top: 2px; color: #898c95; font-size: 11.5px; }
.sig-item-meta { display: flex; align-items: center; gap: 8px; flex: none; color: #898c95; font-size: 11.5px; }
.sig-hash { cursor: help; text-decoration: underline dotted; }
</style>
