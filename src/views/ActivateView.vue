<script setup>
/**
 * 账号激活页
 *
 * 用户收到管理员发出的「账号激活邮件」后，点击邮件中的链接进入本页
 * （链接形如 /#/activate?email=xxx），设置初始密码后完成注册。
 *
 * 原型说明：不校验激活链接的 token，任意访问都按「待激活」处理；
 * 激活成功后写入登录态并提示前往登录页。
 */
import { computed, reactive, ref } from 'vue'
import { CircleCheck, Hide, View } from '@element-plus/icons-vue'
import { useRoute } from 'vue-router'
import { getUserProjectRoles } from '../data/platformManagement.js'
import AuthBrandPanel from '../components/auth/AuthBrandPanel.vue'

const route = useRoute()
const DEFAULT_PROJECT_ID = '1'

/** 邮件链接里带的邮箱；直接打开本页时给一个示例值 */
const email = computed(() => String(route.query.email || 'user01@ctms-demo.cn'))

const form = reactive({ password: '', confirm: '' })
const passwordVisible = ref(false)
const errorText = ref('')
const activated = ref(false)
const account = computed(() => email.value.split('@')[0])

/** 密码强度规则，实时校验 */
const rules = computed(() => [
  { label: '长度不少于 8 位', ok: form.password.length >= 8 },
  { label: '同时包含大写字母与小写字母', ok: /[a-z]/.test(form.password) && /[A-Z]/.test(form.password) },
  { label: '包含数字', ok: /\d/.test(form.password) },
  { label: '包含特殊字符（如 !@#$%）', ok: /[^A-Za-z0-9]/.test(form.password) }
])
const allPassed = computed(() => rules.value.every(r => r.ok))
const mismatch = computed(() => form.confirm.length > 0 && form.confirm !== form.password)

function togglePassword() {
  passwordVisible.value = !passwordVisible.value
}

function activate() {
  errorText.value = ''
  if (!allPassed.value) return (errorText.value = '密码不满足强度要求，请按下方规则重新设置')
  if (form.confirm !== form.password) return (errorText.value = '两次输入的密码不一致')

  // 原型：激活链接不做校验，直接置为已激活并写入登录态
  const roles = getUserProjectRoles(account.value, DEFAULT_PROJECT_ID)
  localStorage.setItem('ctms_current_account', account.value)
  localStorage.setItem('ctms_current_role', roles[0] || '系统管理员')
  activated.value = true
}

function goLogin() {
  window.location.hash = '#/login'
  window.location.reload()
}
</script>

<template>
  <div class="ctms-auth-layout activation-layout">
    <AuthBrandPanel heading="激活临床试验管理账号" />
    <main class="ctms-auth-main">
      <div v-show="!activated" class="ctms-auth-card">
        <h1 class="activation-title">账号激活</h1>
        <p class="activation-note">演示环境：不会校验激活链接或保存密码，请勿输入真实凭据。</p>
        <el-form label-position="top" @submit.prevent="activate">
          <el-form-item label="邮箱" for="activation-email">
            <el-input id="activation-email" :model-value="email" readonly />
          </el-form-item>
          <el-form-item label="初始密码" for="activation-password">
            <el-input id="activation-password" v-model="form.password" :type="passwordVisible ? 'text' : 'password'"
              placeholder="请输入初始密码" autocomplete="new-password" aria-describedby="activation-rules">
              <template #suffix>
                <el-button link :icon="passwordVisible ? View : Hide" :aria-label="passwordVisible ? '隐藏密码' : '显示密码'"
                  :aria-pressed="passwordVisible" @click="togglePassword" />
              </template>
            </el-input>
          </el-form-item>
          <el-form-item label="确认密码" for="activation-confirm" :error="mismatch ? '两次输入的密码不一致' : ''">
            <el-input id="activation-confirm" v-model="form.confirm" :type="passwordVisible ? 'text' : 'password'"
              placeholder="请再次输入初始密码" autocomplete="new-password" />
          </el-form-item>
          <ul id="activation-rules" class="activation-rules">
            <li v-for="rule in rules" :key="rule.label" :class="{ 'is-met': rule.ok }">
              {{ rule.label }}（{{ rule.ok ? '已满足' : '未满足' }}）
            </li>
          </ul>
          <el-alert v-if="errorText" class="activation-feedback" :title="errorText" type="error" :closable="false" />
          <el-button class="activation-submit" native-type="submit" type="primary">模拟激活</el-button>
        </el-form>
        <div class="activation-links">
          <el-button link @click="goLogin">已有账号？返回登录</el-button>
          <span>需要帮助请联系机构管理员</span>
        </div>
      </div>
      <div v-show="activated" class="ctms-auth-card activation-done">
        <el-icon class="activation-success-icon"><CircleCheck /></el-icon>
        <h1 class="activation-title">模拟激活完成</h1>
        <p class="activation-note">账号 <strong>{{ email }}</strong> 的模拟激活已完成，未创建真实账号或保存密码。</p>
        <el-button class="activation-submit" type="primary" @click="goLogin">前往登录</el-button>
      </div>
    </main>
  </div>
</template>

<style scoped>
.activation-title { margin: 0 0 var(--space-2); font-size: var(--ctms-fs-page-title); line-height: 1.35; }
.activation-note { margin: 0 0 var(--space-4); color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: 1.5; overflow-wrap: anywhere; }
.activation-rules { display: grid; gap: var(--space-1); margin: 0 0 var(--space-4); padding: var(--space-3) var(--space-3) var(--space-3) var(--space-6); background: var(--ctms-fill-weak); border-radius: var(--radius-md); color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: 1.45; }
.activation-rules .is-met { color: var(--el-color-success-dark-2); }
.activation-feedback { margin-bottom: var(--space-3); }
.activation-submit { width: 100%; }
.activation-links { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-3); font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); }
.activation-done { text-align: center; }
.activation-success-icon { color: var(--el-color-success-dark-2); font-size: 34px; margin-bottom: var(--space-3); }
@media (min-width: 901px) and (min-height: 541px) {
  .activation-layout { display: grid; grid-template-areas: "activation"; }
  .activation-layout > * { grid-area: activation; }
  .activation-layout .ctms-auth-main { position: relative; inset: auto; transform: none; place-self: center end; margin: var(--space-6) 56px; }
}
</style>
