/**
 * 电子签名（2026-10-27）
 *
 * ## 法规依据
 * · **21 CFR Part 11**：电子签名必须含三要素 —— 签署人身份、签署含义、签署时间；且不可篡改。
 * · **《电子签名法》第十四条**：可靠电子签名需「签名人专有、签署时仅由其控制、签署后改动可被发现」。
 *
 * ## 本文件做什么
 * 1. 定义二次认证方式（密码 / CA App 扫码）
 * 2. 存签名记录（谁 + 什么身份 + 什么意思 + 什么时候 + 内容哈希 + 认证方式）
 * 3. 提供内容哈希，供后续验签「内容有没有被改过」
 *
 * ⚠️ 原型用简易哈希 + 前端存储；正式版必须由**后端**计算 SHA-256 并落库，
 *    前端只提交待签内容摘要，不能自己算完就说"签好了"。
 */
import { reactive } from 'vue'

export const AUTH_METHODS = [
  { value: 'password', label: '演示密码', hint: '原型接受演示密码，不验证真实身份' },
  { value: 'ca', label: '模拟 CA 扫码', hint: '仅模拟扫码流程，不连接 CA 服务' }
]

/** 签名记录：{ id, target, targetId, userName, role, meaning, authMethod, signedAt, reason, contentHash } */
export const signatures = reactive([])

/** 简易内容哈希（原型用；正式版由后端算 SHA-256） */
export function contentHash(obj) {
  const str = JSON.stringify(obj ?? '')
  let h = 5381
  for (let i = 0; i < str.length; i += 1) h = ((h << 5) + h + str.charCodeAt(i)) | 0
  return 'demo:' + (h >>> 0).toString(16).padStart(8, '0')
}

function nowText() {
  const d = new Date()
  const p2 = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`
}

/**
 * 追加一条签名
 * @param payload.target    业务对象类型（立项 / 方案变更 / 入组 / 知情同意 …）
 * @param payload.targetId  业务对象 id
 * @param payload.meaning   签署含义（批准立项 / 确认入组 …），由调用方传，不允许用户自己填
 * @param payload.content   被签内容的快照（用于算哈希）
 */
export function addSignature(payload) {
  const rec = {
    id: 'SIG-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    signedAt: nowText(),
    contentHash: contentHash(payload.content),
    ...payload
  }
  delete rec.content
  signatures.push(rec)
  return rec
}

/** 取某业务对象上的全部签名（按时间正序） */
export function signaturesOf(target, targetId) {
  return signatures
    .filter(s => s.target === target && s.targetId === targetId)
    .slice()
    .sort((a, b) => String(a.signedAt).localeCompare(String(b.signedAt)))
}

/** 二次认证校验：密码方式在原型里接受 admin123 / 123456，CA 方式由弹窗模拟扫码 */
export function verifyPassword(pwd) {
  return pwd === 'admin123' || pwd === '123456'
}
