<script setup>
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { User, Lock, View, Hide, TopRight } from '@element-plus/icons-vue'
import { useRoute, useRouter } from 'vue-router'
import { serverAuth, signInPublic } from '../utils/publicAuth.js'
import { getUserProjectRoles, resolveLocalDemoLogin } from '../data/platformManagement.js'
import { resolveLoginDestination } from '../router/loginDestination.js'
import { mvpHospitalLanding } from '../data/mvpNavigation.js'
import AuthBrandPanel from '../components/auth/AuthBrandPanel.vue'

/** 默认进入的项目：演示账号在 CTMS-2026-001 里角色最全 */
const DEFAULT_PROJECT_ID = '1'
const defaultAccount = serverAuth ? '' : 'adminuser'

const view = ref('login')          // login | forgot
const activeTab = ref('account')   // account | email | phone
const passwordVisible = ref(false)
const submitting = ref(false)
const route = useRoute(), router = useRouter()
const errorText = ref(serverAuth && route.query.reason === 'session' ? '请登录以继续。会话失效后需要重新登录。' : '')

const form = reactive({
  account: defaultAccount,
  password: defaultAccount,
  remember: true
})

const LOGIN_TABS = [
  { key: 'account', label: '账号登录', field: '账号', placeholder: '请输入用户名' },
  { key: 'email', label: '邮箱', field: '邮箱', placeholder: '请输入邮箱' },
  { key: 'phone', label: '手机号', field: '手机号', placeholder: '请输入手机号' }
]
const activeTabMeta = computed(() => LOGIN_TABS.find(t => t.key === activeTab.value) || LOGIN_TABS[0])

function switchTab(key) {
  if (key !== 'account' && activeTab.value === 'account' && form.account === defaultAccount) form.account = ''
  if (key === 'account' && !form.account) form.account = defaultAccount
  activeTab.value = key
  errorText.value = ''
}

function selectInterviewDemo() {
  if (serverAuth || submitting.value) return
  switchTab('account')
  form.account = 'user01'
  form.password = 'demo'
}

function togglePassword() {
  passwordVisible.value = !passwordVisible.value
}

async function doLogin() {
  if (submitting.value) return
  errorText.value = ''
  const username = form.account.trim()
  if (!username) return (errorText.value = `请输入${activeTabMeta.value.field}`)
  if (!form.password) return (errorText.value = '请输入密码')

  submitting.value = true
  let account
  if (serverAuth) {
    const result = await signInPublic(username, form.password)
    if (result.error) {
      errorText.value = result.error
      submitting.value = false
      return
    }
    account = result.account
  } else {
    account = resolveLocalDemoLogin(username, form.password)
    if (!account) {
      errorText.value = '账号或密码不正确。'
      submitting.value = false
      return
    }
  }
  form.password = ''
  const roles = getUserProjectRoles(account, DEFAULT_PROJECT_ID)
  localStorage.setItem('ctms_current_account', account)
  localStorage.setItem('ctms_current_role', roles[0] || '系统管理员')
  if (!serverAuth) {
    if (!form.remember) sessionStorage.setItem('ctms_no_remember', '1')
    else sessionStorage.removeItem('ctms_no_remember')
  }
  const destination = resolveLoginDestination(router, route.query.next)
    ?? router.resolve(mvpHospitalLanding(roles[0])).fullPath
  window.location.hash = `#${destination}`
  window.location.reload()
}

/* ---------------- 忘记密码 / 身份认证 ---------------- */

const forgot = reactive({
  verifyType: 'email',
  account: '',
  code: '',
  countdown: 0
})
let timer = null
onBeforeUnmount(() => { if (timer) clearInterval(timer) })

const forgotAccountLabel = computed(() => (forgot.verifyType === 'email' ? '邮箱' : '手机号'))
const forgotCodeLabel = computed(() => (forgot.verifyType === 'email' ? '邮箱验证码' : '短信验证码'))
const forgotPlaceholder = computed(() => (forgot.verifyType === 'email' ? '请输入邮箱' : '请输入手机号'))
const forgotCodePlaceholder = computed(() => (forgot.verifyType === 'email' ? '请输入邮箱验证码' : '请输入短信验证码'))
const canSubmitForgot = computed(() => Boolean(forgot.account.trim() && forgot.code.trim()))

function openForgot() {
  view.value = 'forgot'
  errorText.value = ''
}
function closeForgot() {
  view.value = 'login'
  if (timer) { clearInterval(timer); timer = null }
  forgot.countdown = 0
}
function sendVerifyCode() {
  if (forgot.countdown > 0) return
  if (!forgot.account.trim()) return (errorText.value = `请先填写${forgotAccountLabel.value}`)
  forgot.countdown = 60
  timer = setInterval(() => {
    forgot.countdown -= 1
    if (forgot.countdown <= 0) { clearInterval(timer); timer = null }
  }, 1000)
}
function forgotNext() {
  if (!canSubmitForgot.value) return
  closeForgot()
  errorText.value = '模拟验证已完成；密码未被重置，请联系系统管理员处理'
}

function onRegister() {
  errorText.value = '账号由机构管理员统一开通，请联系机构办或系统管理员'
}
function onHelp() {
  errorText.value = '请联系机构管理员获取系统使用手册或登录帮助'
}
</script>

<template>
  <div class="ctms-auth-layout">
    <AuthBrandPanel />

    <main class="ctms-auth-main">
      <div v-show="view === 'login'" class="panel-view">
        <div class="ctms-auth-card">
          <h1 class="login-title">登录系统</h1>
          <p class="auth-demo-note"><strong>合成演示环境</strong>{{ serverAuth ? " · 请使用获发的演示账号。" : " · 请勿输入真实凭据。" }}</p>

          <el-form label-position="top" @submit.prevent="doLogin">
            <el-form-item :label="activeTabMeta.field" for="login-account">
              <el-input id="login-account" v-model="form.account" :placeholder="activeTabMeta.placeholder" :prefix-icon="User" autocomplete="username" />
            </el-form-item>

            <div class="login-password-field">
              <el-form-item label="密码" for="login-password">
                <el-input id="login-password" v-model="form.password" :type="passwordVisible ? 'text' : 'password'" :prefix-icon="Lock" placeholder="请输入密码" autocomplete="current-password">
                  <template #suffix>
                    <el-button link :icon="passwordVisible ? View : Hide" :aria-label="passwordVisible ? '隐藏密码' : '显示密码'" :aria-pressed="passwordVisible" @click="togglePassword" />
                  </template>
                </el-input>
              </el-form-item>
              <el-button v-if="!serverAuth" class="forgot-link" link type="primary" @click="openForgot">忘记密码？</el-button>
            </div>

            <el-alert v-if="errorText" class="form-feedback" :title="errorText" type="error" :closable="false" />
            <el-button native-type="submit" class="login-submit" type="primary" :loading="submitting">
              进入试验工作台 <el-icon><TopRight /></el-icon>
            </el-button>
          </el-form>

          <el-button v-if="!serverAuth" link type="primary" class="login-interview" @click="selectInterviewDemo">
            使用 001 多角色演示账号
          </el-button>

          <details v-if="!serverAuth" class="login-options">
            <summary>其他登录选项</summary>
            <div class="login-tabs" role="group" aria-label="登录方式">
              <el-button v-for="tab in LOGIN_TABS" :key="tab.key" link :type="activeTab === tab.key ? 'primary' : 'default'" :aria-pressed="activeTab === tab.key" @click="switchTab(tab.key)">
                {{ tab.label }}
              </el-button>
            </div>
            <el-checkbox v-model="form.remember">记住我</el-checkbox>
            <div class="form-links">
              <el-button link @click="onRegister">新用户注册</el-button>
              <el-button link @click="onHelp">帮助中心</el-button>
            </div>
          </details>
        </div>
      </div>

      <div v-show="view === 'forgot'" class="panel-view">
        <div class="ctms-auth-card">
          <h2 class="forgot-title">身份认证</h2>
          <p class="auth-demo-note">演示流程：不会发送或验证验证码，也不会重置密码。</p>

          <el-form label-position="top" @submit.prevent="forgotNext">
            <el-radio-group v-model="forgot.verifyType" class="verify-types" aria-label="认证方式">
              <el-radio value="email">邮箱认证</el-radio>
              <el-radio value="phone">手机号认证</el-radio>
            </el-radio-group>

            <el-form-item :label="forgotAccountLabel" for="forgot-account" required>
              <el-input id="forgot-account" v-model="forgot.account" :placeholder="forgotPlaceholder" />
            </el-form-item>

            <el-form-item :label="forgotCodeLabel" for="forgot-code" required>
              <div class="verify-code-wrap">
                <el-input id="forgot-code" v-model="forgot.code" maxlength="6" :placeholder="forgotCodePlaceholder" />
                <el-button :disabled="forgot.countdown > 0" @click="sendVerifyCode">
                  {{ forgot.countdown > 0 ? `${forgot.countdown} 秒后重试` : '模拟获取验证码' }}
                </el-button>
              </div>
              <div class="forgot-tip">可填写演示内容以体验后续界面。</div>
            </el-form-item>

            <el-alert v-if="errorText" class="form-feedback" :title="errorText" type="error" :closable="false" />
            <div class="forgot-actions">
              <el-button @click="closeForgot">取消</el-button>
              <el-button native-type="submit" type="primary" :disabled="!canSubmitForgot">下一步</el-button>
            </div>
          </el-form>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.login-title { margin: 0 0 4px; color: #0f172a; font-size: 24px; font-weight: 600; line-height: 1.35; }
.auth-demo-note { margin: 0 0 24px; color: #64748b; font-size: 12px; line-height: 1.5; }
.login-options { position: absolute; top: calc(100% + 8px); right: 0; left: 0; padding: 4px 12px; color: #526680; font-size: 12px; }
.login-options[open] { background: white; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; }
.login-options summary { cursor: pointer; }
.login-tabs, .form-links { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block: var(--space-2); }
.login-tabs > .el-button + .el-button, .form-links > .el-button + .el-button { margin-left: 0; }
.form-links { justify-content: space-between; }
.login-password-field { position: relative; }
.forgot-link { position: absolute; inset: 0 0 auto auto; }
.form-feedback { margin-bottom: var(--space-3); }
.login-submit { width: 100%; margin-top: var(--space-2); }
.forgot-title { font-size: var(--ctms-fs-page-title); line-height: 32px; font-weight: 600; color: var(--ctms-text-1); margin: 0 0 var(--space-2); }
.verify-types { margin-bottom: var(--space-3); }
.verify-code-wrap { display: flex; align-items: center; gap: var(--space-2); width: 100%; }
.verify-code-wrap > .el-input { flex: 1; min-width: 0; }
.forgot-tip { margin-top: var(--space-1); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.forgot-actions { display: flex; justify-content: flex-end; gap: var(--space-2); }
.forgot-actions > .el-button + .el-button { margin-left: 0; }

@media (max-width: 900px), (max-height: 540px) {
  .login-options { position: static; margin-top: var(--space-3); padding-inline: 0; }
}
.login-interview { margin-top: var(--space-3); max-width: 100%; }
</style>
