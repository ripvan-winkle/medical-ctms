<script setup>
/**
 * 未登录页面的左侧品牌区（登录页 / 账号激活页共用）
 *
 * 版式见 CTMS 设计规范 v1.0 第 0 章「登录页 · 左侧品牌区」。
 * 内容为固定品牌信息，无需 props。
 */
</script>

<template>
  <aside class="brand-panel">
    <div class="deco-circle deco-1"></div>
    <div class="deco-circle deco-2"></div>
    <div class="deco-circle deco-3"></div>
    <div class="deco-dot d1"></div>
    <div class="deco-dot d2"></div>
    <div class="deco-dot d3"></div>

    <div class="brand-content">
      <div class="lg-brand-logo">
        <div class="logo-mark">C</div>
        <span class="logo-name">CTMS</span>
        <span class="logo-beta">beta</span>
      </div>

      <h1 class="brand-title">临床试验管理系统</h1>

      <p class="brand-desc">
        面向临床试验全生命周期的数字化项目管理平台，<br>
        覆盖项目立项、试验参与者管理、访视、监查、质控与结项全流程，<br>
        提升临床运营效率，实现试验过程规范化与可视化。
      </p>
    </div>
  </aside>
</template>

<style scoped>
.brand-panel {
  flex: 1;
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 60px 80px;
  color: #fff;
  background: linear-gradient(135deg, #002a9e 0%, #003fc0 45%, #0066f2 100%);
}
.deco-circle {
  position: absolute;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, .12);
  pointer-events: none;
}
.deco-1 { width: 480px; height: 480px; top: -120px; right: -100px; }
.deco-2 { width: 300px; height: 300px; bottom: -80px; left: -60px; border-color: rgba(255, 255, 255, .08); }
.deco-3 { width: 180px; height: 180px; top: 40%; right: 15%; border-color: rgba(255, 255, 255, .15); }
.deco-dot {
  position: absolute;
  width: 10px; height: 10px;
  border-radius: 50%;
  background: rgba(255, 255, 255, .4);
  pointer-events: none;
}
.deco-dot.d1 { top: 22%; right: 28%; }
.deco-dot.d2 { bottom: 18%; left: 32%; width: 6px; height: 6px; }
.deco-dot.d3 { top: 62%; right: 42%; width: 8px; height: 8px; background: rgba(255, 255, 255, .28); }

.brand-content { position: relative; z-index: 1; max-width: 520px; }
/* ⚠️ 类名必须带 lg- 前缀：global.css 里也有 .brand-logo（顶栏 logo，19×19），
 *    scoped 只加属性选择器，**不会**阻止全局同名类生效 —— 曾因此把这里的 logo 挤成 19×19。
 *    子元素加 flex-shrink:0 作为二次防护。 */
.lg-brand-logo { display: flex; align-items: center; gap: 12px; margin-bottom: 40px; flex-shrink: 0; }
.logo-mark {
  flex-shrink: 0;
  width: 44px; height: 44px;
  border-radius: 10px;
  background: rgba(255, 255, 255, .18);
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; font-weight: 700;
}
.logo-name { font-size: 22px; font-weight: 700; letter-spacing: .5px; }
.logo-beta {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, .18);
  align-self: flex-end;
  margin-bottom: 4px;
}
.brand-title { font-size: 36px; font-weight: 700; margin: 0 0 32px; letter-spacing: 1px; }
.brand-desc { font-size: 14px; line-height: 2; color: rgba(255, 255, 255, .65); margin: 0; }

@media (max-width: 1100px) {
  .brand-panel { padding: 40px; }
  .brand-title { font-size: 28px; }
}
@media (max-width: 767px) { .brand-panel { display: none; } }
</style>
