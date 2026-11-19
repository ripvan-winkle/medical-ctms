<script setup>
import { FirstAidKit, MagicStick } from '@element-plus/icons-vue'

defineProps({ heading: { type: String, default: '登录临床试验管理工作台' } })
</script>

<template>
    <section class="login-brand" aria-label="CTMS 临床试验管理系统">
      <div class="brand-lockup">
        <span class="brand-mark" aria-hidden="true"><el-icon><FirstAidKit /></el-icon></span>
        <div><strong>CTMS</strong><span>Clinical Trial Management System</span></div>
      </div>

      <div class="brand-copy">
        <span class="brand-pill"><el-icon><MagicStick /></el-icon> CTMS · 临床研究</span>
        <p class="brand-heading">{{ heading }}</p>
        <p>从立项、启动到执行与关中心，在同一工作台查看项目进度、核对依据和处理待办。</p>
      </div>

        <svg
          class="rag-flow"
          viewBox="0 0 500 520"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          focusable="false"
        >
          <path class="rag-flow-link" d="M70,95 L200,180" />
          <path class="rag-flow-link" d="M70,180 L200,180" />
          <path class="rag-flow-link" d="M70,265 L200,180" />
          <path class="rag-flow-link" d="M200,180 L315,180" />
          <path class="rag-flow-link" d="M315,180 L405,110" />
          <path class="rag-flow-link" d="M315,180 L405,250" />
          <path class="rag-flow-link" d="M405,110 L300,385" />
          <path class="rag-flow-link" d="M405,250 L300,385" />

          <circle class="rag-node-src" cx="70" cy="95" r="6" />
          <circle class="rag-node-dot" cx="70" cy="95" r="2.2" />
          <circle class="rag-node-src" cx="70" cy="180" r="6" />
          <circle class="rag-node-dot" cx="70" cy="180" r="2.2" />
          <circle class="rag-node-src" cx="70" cy="265" r="6" />
          <circle class="rag-node-dot" cx="70" cy="265" r="2.2" />
          <text class="rag-flow-label" x="70" y="62" text-anchor="middle">INITIATION</text>

          <g class="rag-flow-node">
            <circle class="rag-node-halo" cx="200" cy="180" r="17" />
            <circle class="rag-node-ring" cx="200" cy="180" r="10" />
            <circle class="rag-node-core" cx="200" cy="180" r="3.2" />
            <text class="rag-flow-label" x="200" y="210" text-anchor="middle">START-UP</text>
          </g>
          <g class="rag-flow-node">
            <circle class="rag-node-halo" cx="315" cy="180" r="17" />
            <circle class="rag-node-ring" cx="315" cy="180" r="10" />
            <circle class="rag-node-core" cx="315" cy="180" r="3.2" />
            <text class="rag-flow-label" x="315" y="210" text-anchor="middle">CONDUCT</text>
          </g>
          <g class="rag-flow-node">
            <circle class="rag-node-halo" cx="405" cy="110" r="17" />
            <circle class="rag-node-ring" cx="405" cy="110" r="10" />
            <circle class="rag-node-core" cx="405" cy="110" r="3.2" />
            <text class="rag-flow-label" x="430" y="180" text-anchor="middle">MONITORING</text>
          </g>
          <g class="rag-flow-node">
            <circle class="rag-node-halo" cx="405" cy="250" r="17" />
            <circle class="rag-node-ring" cx="405" cy="250" r="10" />
            <circle class="rag-node-core" cx="405" cy="250" r="3.2" />
            <text class="rag-flow-label" x="405" y="280" text-anchor="middle">CLOSEOUT</text>
          </g>
          <g class="rag-flow-node">
            <circle class="rag-node-halo" cx="300" cy="385" r="17" />
            <circle class="rag-node-ring" cx="300" cy="385" r="10" />
            <circle class="rag-node-core" cx="300" cy="385" r="3.2" />
            <text class="rag-flow-label" x="300" y="415" text-anchor="middle">ARCHIVE</text>
          </g>
        </svg>
      <div class="brand-status">
        <div><i></i><em>INITIATION</em><strong>立项与启动</strong></div>
        <div><i></i><em>CLINICAL OPERATIONS</em><strong>执行与监查</strong></div>
        <div><i></i><em>CLOSEOUT</em><strong>关中心与归档</strong></div>
      </div>
    </section>
</template>

<style scoped>
.login-brand { position: relative; min-height: 100%; display: flex; flex-direction: column; justify-content: space-between; gap: 48px; padding: 48px; }
.brand-lockup { display: flex; align-items: center; gap: 12px; }
.brand-lockup strong, .brand-lockup div span { display: block; }
.brand-lockup strong { font-size: 16px; line-height: 1.35; }
.brand-lockup div span { margin-top: 4px; color: #94a3b8; font-size: 12px; }
.brand-mark { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 10px; background: var(--login-blue); color: white; font-size: 19px; box-shadow: 0 10px 24px #1677ff2e; }
.brand-copy { position: relative; z-index: 1; max-width: min(576px, 45%); margin: 48px 0; }
.brand-pill { display: inline-flex; align-items: center; gap: 8px; padding: 4px 8px; margin-bottom: 24px; border-radius: 999px; background: #f2f7ff; color: var(--login-blue); font-size: 12px; font-weight: 600; }
.brand-copy p { margin: 16px 0 0; color: #64748b; font-size: 14px; line-height: 1.65; }
.brand-copy .brand-heading { margin: 0; color: #0f172a; font-size: 30px; font-weight: 600; line-height: 1.35; }
.brand-status { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); width: 70%; gap: 12px; padding-top: 24px; border-top: 1px solid #f1f5f9; text-align: center; }
.brand-status > div { display: grid; justify-items: center; gap: 8px; }
.brand-status i { width: 7px; height: 7px; border-radius: 50%; background: #10b981; box-shadow: 0 0 0 3px #10b9811f; }
.brand-status > div:last-child i { background: var(--login-blue); box-shadow: 0 0 0 3px #1677ff1f; }
.brand-status em, .rag-flow-label { font: 600 12px var(--font-mono); letter-spacing: .12em; color: #94a3b8; fill: #8496ad; }
.brand-status strong { font-size: 13px; }
.rag-flow { position: absolute; top: 44px; right: clamp(430px, 34.6vw, 500px); width: min(430px, 34%); opacity: .5; pointer-events: none; }
.rag-flow-link { fill: none; stroke: #a9c2e8; stroke-dasharray: 3 7; }
.rag-node-src, .rag-node-ring, .rag-node-halo { fill: none; stroke: #a9c2e8; }
.rag-node-halo { opacity: .3; }
.rag-node-dot { fill: #6f9fe0; }
.rag-node-core { fill: #2f86ff; }
@media (max-width: 900px), (max-height: 540px) {
  .login-brand { min-height: auto; gap: 16px; padding: 24px; }
  .brand-copy { max-width: 576px; margin: 12px 0; }
  .brand-copy .brand-heading { font-size: 24px; }
  .brand-pill { margin-bottom: 12px; }
  .brand-status, .rag-flow { display: none; }
}
</style>
