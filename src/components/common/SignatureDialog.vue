<script setup>
/**
 * 电子签名弹窗（2026-10-27）
 *
 * 依据 21 CFR Part 11 /《电子签名法》第十四条，签名必须满足：
 * · **签名人专有** —— 必须二次认证，不能点一下就签
 * · **签署含义明确** —— 含义由调用方传入（批准立项 / 确认入组），不允许用户自己填
 * · **可追溯** —— 记录签署时间、认证方式、内容哈希
 *
 * 二次认证两种方式（用户可选）：
 * ① 二次认证密码  ② CA 证书 App 扫码
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Lock, Iphone, CircleCheck } from '@element-plus/icons-vue'
import { AUTH_METHODS, addSignature, verifyPassword, contentHash } from '../../data/signature.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** 业务对象类型，如「立项」「方案变更」「入组」「知情同意」 */
  target: { type: String, default: '' },
  targetId: { type: [String, Number], default: '' },
  /** 签署含义，如「批准立项」「确认入组」 */
  meaning: { type: String, default: '' },
  /** 被签内容快照（用于算哈希） */
  content: { type: Object, default: null },
  /** Optional business preflight, evaluated immediately before recording a signature. */
  validate: { type: Function, default: null },
  /** 签署人 */
  signer: { type: String, default: '当前用户' },
  signerRole: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'signed'])

const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

const authMethod = ref('password')
const password = ref('')
const reason = ref('')
const caScanned = ref(false)
const caScanning = ref(false)
let scanTimer = null
function cancelScan() {
  if (scanTimer !== null) window.clearTimeout(scanTimer)
  scanTimer = null
  caScanning.value = false
  caScanned.value = false
}

watch(() => props.modelValue, v => {
  cancelScan()
  if (!v) return
  authMethod.value = 'password'
  password.value = ''
  reason.value = ''
}, { flush: 'sync' })
watch(authMethod, cancelScan, { flush: 'sync' })
onBeforeUnmount(cancelScan)

/** 二维码图案：用内容哈希做伪随机，保证同一份内容图案一致 */
const qrCells = computed(() => {
  const seed = contentHash(props.content || props.targetId || 'ctms')
  const cells = []
  let h = 0
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) | 0
  for (let i = 0; i < 441; i += 1) {
    h = (h * 1103515245 + 12345) | 0
    cells.push(((h >>> 16) & 1) === 1)
  }
  return cells
})

/** 模拟 CA App 扫码：真实系统要等 CA 平台回调，原型给 1.2 秒的"已扫码" */
function simulateCaScan() {
  cancelScan()
  caScanning.value = true
  scanTimer = window.setTimeout(() => {
    scanTimer = null
    if (!props.modelValue || authMethod.value !== 'ca') return
    caScanning.value = false
    caScanned.value = true
    ElMessage.success('CA 证书验证通过（模拟）')
  }, 1200)
}

const canSubmit = computed(() => {
  if (authMethod.value === 'password') return password.value.trim().length > 0
  return caScanned.value
})

function submit() {
  if (!canSubmit.value) {
    return ElMessage.warning(authMethod.value === 'password' ? '请输入二次认证密码' : '请先完成 CA App 扫码')
  }
  if (authMethod.value === 'password' && !verifyPassword(password.value.trim())) {
    return ElMessage.error('二次认证密码错误（原型可用 admin123 或 123456）')
  }
  if (props.validate) {
    const result = props.validate()
    if (result !== true) return ElMessage.warning(typeof result === 'string' ? result : '签署对象已变化，请重新检查')
  }
  const rec = addSignature({
    target: props.target,
    targetId: props.targetId,
    userName: props.signer,
    role: props.signerRole,
    meaning: props.meaning,
    authMethod: authMethod.value === 'password' ? '二次认证密码' : 'CA App 扫码',
    reason: reason.value.trim(),
    content: props.content
  })
  visible.value = false
  ElMessage.success(`已签署：${props.meaning}`)
  emit('signed', rec)
}
</script>

<template>
  <el-dialog v-model="visible" title="电子签名" width="560px" align-center destroy-on-close append-to-body>
    <div class="sig-head">
      <div><span>签署人</span><b>{{ signer }}</b></div>
      <div><span>身份</span><b>{{ signerRole || '—' }}</b></div>
      <div class="sig-head-meaning"><span>签署含义</span><b class="sig-meaning">{{ meaning }}</b></div>
    </div>

    <el-form label-position="top" class="sig-form">
      <el-form-item label="二次认证">
        <el-radio-group v-model="authMethod">
          <el-radio-button v-for="m in AUTH_METHODS" :key="m.value" :value="m.value">{{ m.label }}</el-radio-button>
        </el-radio-group>
        <div class="sig-hint">{{ (AUTH_METHODS.find(m => m.value === authMethod) || {}).hint }}</div>
      </el-form-item>

      <template v-if="authMethod === 'password'">
        <el-form-item label="认证密码">
          <el-input v-model="password" type="password" show-password :prefix-icon="Lock" placeholder="请输入演示密码" @keyup.enter="submit" />
          <div class="sig-hint">请输入演示密码，确认签署含义</div>
        </el-form-item>
      </template>

      <template v-else>
        <el-form-item label="CA 扫码">
          <div class="sig-ca">
            <div class="sig-qr" aria-hidden="true">
              <i v-for="(on, i) in qrCells" :key="i" :class="{ on }" />
            </div>
            <div class="sig-ca-side">
              <template v-if="caScanned">
                <el-icon class="sig-ca-ok"><CircleCheck /></el-icon>
                <b>模拟验证通过</b>
                <span>可继续体验签署流程，未验证真实证书</span>
              </template>
              <template v-else>
                <el-icon class="sig-ca-phone"><Iphone /></el-icon>
                <b>模拟 CA 扫码</b>
                <span>点击下方按钮模拟确认，无需使用真实 App</span>
                <el-button size="small" :loading="caScanning" @click="simulateCaScan">模拟扫码确认</el-button>
              </template>
            </div>
          </div>
        </el-form-item>
      </template>

      <el-form-item label="签署理由">
        <el-input v-model="reason" type="textarea" :rows="2" placeholder="选填；数据修改类签名建议填写理由" />
      </el-form-item>
    </el-form>

    <el-alert type="info" :closable="false" show-icon
      title="原型演示：签署记录仅保存在当前页面会话中，刷新后清除；不具备真实身份认证、电子签名或防篡改能力。内容摘要仅供演示。" />

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :disabled="!canSubmit" @click="submit">确认签署</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.sig-head {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px 16px;
  padding: 12px 14px; border-radius: 6px; background: #f7f8fa; margin-bottom: 16px;
}
.sig-head span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.sig-head b { display: block; overflow-wrap: anywhere; margin-top: 3px; font-size: 13px; color: #24242d; }
.sig-head-meaning { grid-column: span 2; }
.sig-meaning { color: #c45656 !important; }

.sig-form :deep(.el-form-item) { margin-bottom: 14px; }
.sig-hint { margin-top: 4px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }

.sig-ca { display: flex; flex-wrap: wrap; gap: var(--space-4); align-items: center; }
.sig-ca-side { flex: 1 1 130px; min-width: 0; }
.sig-qr {
  flex: none; width: 132px; height: 132px; padding: 6px;
  display: grid; grid-template-columns: repeat(21, 1fr); grid-template-rows: repeat(21, 1fr);
  border: 1px solid #e6e6e7; border-radius: 4px; background: #fff;
}
.sig-qr i { display: block; background: #fff; }
.sig-qr i.on { background: #24242d; }
.sig-ca-side { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--ctms-text-2); }
.sig-ca-side b { font-size: 13px; color: #24242d; }
.sig-ca-ok { font-size: 26px; color: #2e7d32; }
.sig-ca-phone { font-size: 26px; color: #0065f2; }

</style>
