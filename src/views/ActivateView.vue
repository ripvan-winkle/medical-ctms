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
import { useRoute, useRouter } from 'vue-router'
import { getUserProjectRoles } from '../data/platformManagement.js'
import AuthBrandPanel from '../components/auth/AuthBrandPanel.vue'

const route = useRoute()
const router = useRouter()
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
  <div class="login-wrapper">
    <!-- ================= 左侧品牌区（与登录页共用） ================= -->
    <AuthBrandPanel />

    <!-- ================= 右侧激活表单 ================= -->
    <main class="form-panel">
      <!-- ---------- 设置初始密码 ---------- -->
      <div v-show="!activated" class="panel-view">
        <div class="form-container">
          <div class="form-logo">
            <span class="logo-text">CTMS</span>
            <span class="logo-divider"></span>
            <span class="logo-sub">Clinical Trial Management System</span>
          </div>

          <h2 class="act-title">账号激活</h2>
          <p class="act-sub">设置初始密码，体验账号激活流程。</p>
          <p class="auth-demo-note">演示环境：不会校验激活链接或保存密码，请勿输入真实凭据。</p>

          <div class="form-field">
            <label for="activation-email">邮箱</label>
            <div class="input-wrap">
              <input id="activation-email" :value="email" type="text" readonly class="readonly">
            </div>
          </div>

          <div class="form-field">
            <label for="activation-password">初始密码</label>
            <div class="input-wrap">
              <input
                id="activation-password"
                v-model="form.password"
                :type="passwordVisible ? 'text' : 'password'"
                placeholder="请输入初始密码"
                autocomplete="new-password"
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

          <div class="form-field">
            <label for="activation-confirm">确认密码</label>
            <div class="input-wrap">
              <input
                id="activation-confirm"
                v-model="form.confirm"
                @keydown.enter.prevent="activate"
                :type="passwordVisible ? 'text' : 'password'"
                placeholder="请再次输入初始密码"
                autocomplete="new-password"
              >
            </div>
            <p v-if="mismatch" class="act-mismatch">两次输入的密码不一致</p>
          </div>

          <ul class="act-rules">
            <li v-for="r in rules" :key="r.label" :class="{ ok: r.ok }">
              <span class="dot" aria-hidden="true"></span>{{ r.label }}（{{ r.ok ? '已满足' : '未满足' }}）
            </li>
          </ul>

          <p v-if="errorText" class="form-error" role="status">{{ errorText }}</p>

          <button type="button" class="login-btn" @click="activate">模拟激活</button>

          <div class="form-links">
            <button type="button" class="text-button" @click="goLogin">已有账号？返回登录</button>
            <span>需要帮助请联系机构管理员</span>
          </div>
        </div>
      </div>

      <!-- ---------- 激活成功 ---------- -->
      <div v-show="activated" class="panel-view">
        <div class="form-container act-done">
          <div class="done-icon">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 6L9 17l-5-5"></path>
            </svg>
          </div>
          <h2 class="act-title center">模拟激活完成</h2>
          <p class="act-sub center">账号 <b>{{ email }}</b> 的模拟激活已完成；未创建真实账号或保存密码。</p>
          <button type="button" class="login-btn" @click="goLogin">前往登录</button>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.auth-demo-note { margin: 12px 0 18px; color: #59677a; font-size: 12px; line-height: 1.6; }
/* ==========================================================================
 * 账号激活页
 * 版式与登录页一致：左侧品牌区 + 右侧白底表单区
 * 令牌见 src/styles/global.css 的 :root（CTMS 设计规范 v1.0）
 * ========================================================================== */
.login-wrapper { display: flex; width: 100%; height: 100%; min-height: 0; overflow: auto; background: #fff; }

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

.act-title { font-size: 24px; font-weight: 600; color: var(--ctms-text-1); margin: 0 0 8px; }
.act-title.center { text-align: center; }
.act-sub { font-size: 13px; line-height: 1.8; color: var(--ctms-text-3); margin: 0 0 32px; }
.act-sub.center { text-align: center; }
.act-sub b { color: var(--ctms-text-2); font-weight: 500; overflow-wrap: anywhere; }

.form-field { margin-bottom: 24px; }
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
.input-wrap input.readonly { color: var(--ctms-text-3); cursor: not-allowed; }
.toggle-pwd {
  position: absolute; right: var(--space-2);
  display: flex; align-items: center;
  padding: 4px;
  color: var(--ctms-text-3);
  border: 0; background: transparent;
  cursor: pointer;
}
.toggle-pwd:hover, .toggle-pwd.on { color: var(--ctms-primary); }

.act-mismatch { margin: 8px 0 0; font-size: 12px; color: var(--ctms-danger); }

.act-rules { list-style: none; margin: 0 0 28px; padding: 12px 14px; background: #f7f7f8; border-radius: 4px; }
.act-rules li {
  display: flex; align-items: center; gap: 8px;
  font-size: 12px; line-height: 2; color: var(--ctms-text-3);
}
.act-rules li .dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: #cacdd3; flex-shrink: 0;
}
.act-rules li.ok { color: #3f8f14; }
.act-rules li.ok .dot { background: var(--ctms-success); }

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
.login-btn:hover { background: var(--color-primary-hover); }
.login-btn:active { transform: translateY(0); }

.form-links { display: flex; justify-content: space-between; margin-top: 20px; font-size: 13px; }
.form-links { gap: 12px; flex-wrap: wrap; color: var(--ctms-text-3); }
.text-button { padding: 0; border: 0; background: transparent; color: var(--ctms-text-3); font: inherit; cursor: pointer; }
.text-button:hover { color: var(--ctms-primary); }
.text-button:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: 3px; }

/* ---------------- 激活成功 ---------------- */
.act-done { text-align: center; }
.done-icon {
  width: 64px; height: 64px;
  margin: 0 auto 24px;
  border-radius: 50%;
  background: #f0f9e8;
  border: 1px solid #b7e08f;
  color: var(--ctms-success);
  display: flex; align-items: center; justify-content: center;
}

@media (max-width: 1100px) {
  .form-container { padding: 40px; }
}
@media (max-width: 767px) {
  .form-panel { min-width: 0; overflow: visible; }
  .form-container { padding: 32px 24px; }
  .form-logo { margin-bottom: 32px; }
}
</style>
