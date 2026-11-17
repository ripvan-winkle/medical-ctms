<script setup>
/**
 * CTMS 登录页
 *
 * 版式参考 EDC 登录页（左侧深蓝渐变品牌区 + 右侧白底表单区），
 * 令牌沿用 CTMS 设计规范 v1.0（见 docs/CTMS设计规范.html 第 0 章）。
 *
 * 这是**原型**登录页：
 * - **不校验账号与密码**，任意非空即可登录（已知账号按其项目角色进入，未知账号给全部角色）
 * - 登录成功后写入 ctms_current_account / ctms_current_role 并进入项目管理
 * - 账号是模块级常量（currentAccount），所以登录后整页刷新一次让它重新求值
 */
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getUserProjectRoles } from '../data/platformManagement.js'
import AuthBrandPanel from '../components/auth/AuthBrandPanel.vue'

const router = useRouter()

/** 默认进入的项目：演示账号在 CTMS-2026-001 里角色最全 */
const DEFAULT_PROJECT_ID = '1'

const view = ref('login')          // login | forgot
const activeTab = ref('account')   // account | email | phone
const passwordVisible = ref(false)
const submitting = ref(false)
const errorText = ref('')

const form = reactive({
  account: 'user01',  // 默认演示账号，已知账号按其项目角色进入；未知账号走 getUserProjectRoles 的兜底（全部角色）
  password: '1',
  remember: true
})

const LOGIN_TABS = [
  { key: 'account', label: '账号登录', field: '账号', placeholder: '请输入用户名' },
  { key: 'email', label: '邮箱', field: '邮箱', placeholder: '请输入邮箱' },
  { key: 'phone', label: '手机号', field: '手机号', placeholder: '请输入手机号' }
]
const activeTabMeta = computed(() => LOGIN_TABS.find(t => t.key === activeTab.value) || LOGIN_TABS[0])

function switchTab(key) {
  activeTab.value = key
  errorText.value = ''
}

function togglePassword() {
  passwordVisible.value = !passwordVisible.value
}

function doLogin() {
  errorText.value = ''
  const account = form.account.trim()
  if (!account) return (errorText.value = `请输入${activeTabMeta.value.field}`)
  if (!form.password) return (errorText.value = '请输入密码')

  // 原型：**不校验账号与密码**，任意非空即可登录。
  // 已知账号按其项目角色进入；未知账号走 getUserProjectRoles 的兜底（全部角色），
  // 方便演示任意角色视角。
  submitting.value = true
  const roles = getUserProjectRoles(account, DEFAULT_PROJECT_ID)
  localStorage.setItem('ctms_current_account', account)
  localStorage.setItem('ctms_current_role', roles[0] || '系统管理员')
  if (!form.remember) sessionStorage.setItem('ctms_no_remember', '1')
  else sessionStorage.removeItem('ctms_no_remember')

  // 整页刷新：currentAccount 是模块级常量，必须重新求值才能切到新账号
  window.location.hash = '#/project'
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
  <div class="login-wrapper">
    <!-- ================= 左侧品牌区（与账号激活页共用） ================= -->
    <AuthBrandPanel />

    <!-- ================= 右侧表单区 ================= -->
    <main class="form-panel">
      <!-- ---------- 登录 ---------- -->
      <div v-show="view === 'login'" class="panel-view">
        <div class="form-container">
          <div class="form-logo">
            <span class="logo-text">CTMS</span>
            <span class="logo-divider"></span>
            <span class="logo-sub">Clinical Trial Management System</span>
          </div>

          <div class="login-tabs">
            <button
              v-for="tab in LOGIN_TABS"
              type="button"
              :aria-pressed="activeTab === tab.key"
              :key="tab.key"
              class="login-tab"
              :class="{ active: activeTab === tab.key }"
              @click="switchTab(tab.key)"
            >{{ tab.label }}</button>
          </div>

          <p class="auth-demo-note">演示环境：登录不会验证账号或密码，请勿输入真实凭据。</p>

          <form @submit.prevent="doLogin">
            <div class="form-field">
              <label for="login-account">{{ activeTabMeta.field }}</label>
              <div class="input-wrap">
                <input
                  id="login-account"
                  v-model="form.account"
                  type="text"
                  :placeholder="activeTabMeta.placeholder"
                  autocomplete="username"
                >
              </div>
            </div>

            <div class="form-field">
              <label for="login-password">密码</label>
              <div class="input-wrap">
                <input
                  id="login-password"
                  v-model="form.password"
                  :type="passwordVisible ? 'text' : 'password'"
                  placeholder="请输入密码"
                  autocomplete="current-password"
                >
                <button type="button" class="toggle-pwd" :class="{ on: passwordVisible }" :aria-label="passwordVisible ? '隐藏密码' : '显示密码'" :aria-pressed="passwordVisible" @click="togglePassword">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                       stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                </button>
              </div>
            </div>

            <p v-if="errorText" class="form-error" role="status">{{ errorText }}</p>

            <div class="form-row">
              <label class="remember-me">
                <input v-model="form.remember" type="checkbox">
                记住我
              </label>
              <button type="button" class="forgot-link text-button" @click="openForgot">忘记密码？</button>
            </div>

            <button type="submit" class="login-btn" :disabled="submitting">登 录</button>
          </form>

          <div class="form-links">
            <button type="button" class="text-button" @click="onRegister">新用户注册</button>
            <button type="button" class="text-button" @click="onHelp">帮助中心</button>
          </div>
        </div>
      </div>

      <!-- ---------- 忘记密码 ---------- -->
      <div v-show="view === 'forgot'" class="panel-view">
        <div class="form-container">
          <h2 class="forgot-title">身份认证</h2>
          <p class="auth-demo-note">演示流程：不会发送或验证验证码，也不会重置密码。</p>

          <div class="verify-types">
            <label class="verify-radio">
              <input v-model="forgot.verifyType" type="radio" value="email">
              <span>邮箱认证</span>
            </label>
            <label class="verify-radio">
              <input v-model="forgot.verifyType" type="radio" value="phone">
              <span>手机号认证</span>
            </label>
          </div>

          <div class="forgot-field">
            <label for="forgot-account" class="forgot-label"><span class="required">*</span>{{ forgotAccountLabel }}</label>
            <input id="forgot-account" v-model="forgot.account" class="forgot-input" type="text" :placeholder="forgotPlaceholder">
          </div>

          <div class="forgot-field">
            <label for="forgot-code" class="forgot-label"><span class="required">*</span>{{ forgotCodeLabel }}</label>
            <div class="verify-code-wrap">
              <input id="forgot-code" v-model="forgot.code" class="forgot-input code-input" type="text" maxlength="6"
                     :placeholder="forgotCodePlaceholder">
              <button class="send-code-btn" type="button" :disabled="forgot.countdown > 0" @click="sendVerifyCode">
                {{ forgot.countdown > 0 ? `${forgot.countdown} 秒后重试` : '模拟获取验证码' }}
              </button>
            </div>
            <div class="forgot-tip">可填写演示内容以体验后续界面。</div>
          </div>

          <p v-if="errorText" class="form-error" role="status">{{ errorText }}</p>

          <div class="forgot-actions">
            <button type="button" class="cancel-btn" @click="closeForgot">取 消</button>
            <button type="button" class="next-btn" :disabled="!canSubmitForgot" @click="forgotNext">下一步</button>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.auth-demo-note { margin: 12px 0 18px; color: #59677a; font-size: 12px; line-height: 1.6; }
/* ==========================================================================
 * 登录页
 * 令牌见 src/styles/global.css 的 :root（CTMS 设计规范 v1.0）
 * ========================================================================== */
.login-wrapper {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: auto;
  background: #fff;
}

/* ---------------- 右侧表单区 ---------------- */
.form-panel { flex: 1; position: relative; background: #fff; overflow: visible; }
.panel-view { width: 100%; height: 100%; display: flex; }
.form-container { width: 100%; max-width: 520px; margin: auto; padding: 40px 80px; }

.form-logo { display: flex; align-items: center; gap: 10px; margin-bottom: 48px; }
.form-logo .logo-text { font-size: 28px; font-weight: 700; color: var(--ctms-text-1); letter-spacing: .5px; }
.form-logo .logo-divider { width: 1px; height: 28px; margin: 0 4px; background: var(--ctms-border); }
.form-logo .logo-sub {
  font-size: 14px; font-weight: 600; line-height: 1.3;
  background: linear-gradient(135deg, #0066f2, #7b5fff);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.login-tabs { display: flex; gap: 28px; margin-bottom: 32px; border-bottom: 1px solid #f1f1f2; }
.login-tab {
  position: relative;
  padding: 10px 0;
  border: 0; background: transparent; font: inherit;
  color: var(--ctms-text-3);
  font-size: 14px;
  cursor: pointer;
  transition: color .2s;
}
.login-tab:hover { color: var(--ctms-text-2); }
.login-tab.active { color: var(--ctms-primary); font-weight: 500; }
.login-tab.active::after {
  content: "";
  position: absolute;
  left: 0; right: var(--space-2); bottom: -1px;
  height: 2px;
  background: var(--ctms-primary);
}

.form-field { margin-bottom: 28px; }
.form-field label { display: block; margin-bottom: 8px; color: var(--ctms-text-2); font-size: 13px; }
.input-wrap { position: relative; display: flex; align-items: center; }
.input-wrap input {
  width: 100%;
  min-height: var(--ctms-control-h);
  padding: 0 var(--space-3);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  outline: none;
  background: transparent;
  color: var(--ctms-text-1);
  font-size: 15px;
  transition: border-color .2s;
}
.input-wrap:has(.toggle-pwd) input { padding-right: var(--space-7); }
.input-wrap input::placeholder { color: var(--color-text-muted); }
.input-wrap input:focus { border-color: var(--color-sky-500); box-shadow: var(--focus-ring); }
.toggle-pwd {
  position: absolute; right: 0;
  display: flex; align-items: center;
  padding: 4px;
  color: var(--ctms-text-3);
  border: 0; background: transparent;
  cursor: pointer;
}
.toggle-pwd:hover, .toggle-pwd.on { color: var(--ctms-primary); }

.form-error {
  margin: -12px 0 16px;
  padding: 8px 12px;
  border-radius: 3px;
  background: #f4e4e8;
  border: 1px solid #f7bcbc;
  color: #c33b3d;
  font-size: 12px;
  line-height: 1.6;
}

.form-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 32px; font-size: 13px; }
.remember-me { display: flex; align-items: center; gap: 6px; color: var(--ctms-text-2); cursor: pointer; }
.remember-me input { width: 14px; height: 14px; accent-color: var(--ctms-primary); }
.forgot-link { color: var(--ctms-primary); text-decoration: none; cursor: pointer; }
.text-button { padding: 0; border: 0; background: transparent; font: inherit; cursor: pointer; }
.text-button:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: 3px; }
.forgot-link:hover { color: var(--ctms-primary-hover); }

.login-btn {
  width: 100%; height: 46px;
  border: none;
  border-radius: var(--radius-md);
  background: var(--color-primary);
  color: #fff;
  font-size: 16px;
  font-weight: 500;
  letter-spacing: 4px;
  cursor: pointer;
  transition: background-color .15s ease;
  box-shadow: var(--shadow-primary);
}
.login-btn:hover:not(:disabled) { background: var(--color-primary-hover); }
.login-btn:active:not(:disabled) { transform: translateY(0); }
.login-btn:disabled { opacity: .6; cursor: not-allowed; }

.form-links { display: flex; justify-content: space-between; margin-top: 20px; font-size: 13px; }
.form-links button { color: var(--ctms-text-3); }
.form-links button:hover { color: var(--ctms-primary); }

/* ---------------- 忘记密码 ---------------- */
.forgot-title { font-size: 24px; font-weight: 600; color: var(--ctms-text-1); margin: 0 0 32px; }
.verify-types { display: flex; gap: 32px; margin-bottom: 28px; }
.verify-radio { display: flex; align-items: center; gap: 6px; font-size: 14px; color: var(--ctms-text-2); cursor: pointer; }
.verify-radio input { accent-color: var(--ctms-primary); }
.forgot-field { margin-bottom: 24px; }
.forgot-label { display: block; margin-bottom: 8px; font-size: 13px; color: var(--ctms-text-2); }
.forgot-label .required { color: var(--ctms-danger); margin-right: 4px; }
.forgot-input {
  width: 100%;
  min-height: var(--ctms-control-h);
  padding: 0 var(--space-3);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  outline: none;
  font-size: 15px;
  color: var(--ctms-text-1);
  transition: border-color .2s;
}
.forgot-input::placeholder { color: var(--color-text-muted); }
.forgot-input:focus { border-bottom-color: var(--ctms-primary); }
.verify-code-wrap { display: flex; align-items: center; gap: 12px; }
.code-input { flex: 1; }
.send-code-btn {
  flex: 0 0 auto;
  height: 32px;
  padding: 0 14px;
  border-radius: 3px;
  border: 1px solid var(--ctms-primary);
  background: #fff;
  color: var(--ctms-primary);
  font-size: 13px;
  cursor: pointer;
  transition: all .2s;
}
.send-code-btn:hover:not(:disabled) { background: var(--ctms-primary-light); }
.send-code-btn:disabled { border-color: var(--ctms-border); color: var(--ctms-text-3); cursor: not-allowed; }
.forgot-tip { margin-top: 8px; font-size: 12px; color: var(--ctms-text-3); }
.forgot-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 36px; }
.cancel-btn, .next-btn {
  height: 32px;
  padding: 0 20px;
  border-radius: 3px;
  font-size: 13px;
  cursor: pointer;
  transition: all .2s;
}
.cancel-btn { border: 1px solid var(--ctms-border); background: #fff; color: #24242d; }
.cancel-btn:hover { border-color: var(--ctms-primary); color: var(--ctms-primary); }
.next-btn { border: 1px solid var(--ctms-primary); background: var(--ctms-primary); color: #fff; }
.next-btn:hover:not(:disabled) { background: var(--ctms-primary-hover); border-color: var(--ctms-primary-hover); }
.next-btn:disabled { opacity: .5; cursor: not-allowed; }

/* ---------------- 窄屏 ---------------- */
@media (max-width: 1100px) {
  .form-container { padding: 40px; }
}
@media (max-width: 767px) {
  .form-panel { min-width: 0; overflow: visible; }
  .form-container { padding: 32px 24px; }
  .form-logo { margin-bottom: 32px; }
  .login-tabs { gap: 20px; }
}
</style>
