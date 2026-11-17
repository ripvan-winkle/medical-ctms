<script setup>
/**
 * 主题样式清单（Styleguide）
 *
 * 目的有两个：
 *   1. 验证 ctms-theme.css **脱离原型也能独立成立**（本页只引 EP 官方样式 + 主题）
 *   2. 给正式项目一个可对照的清单：每个控件长什么样、对应哪个令牌
 */
import { ref } from 'vue'

const dialogVisible = ref(false)
const drawerVisible = ref(false)

const form = ref({
  name: '儿童抽动障碍行为干预示范项目',
  type: '药物临床试验',
  date: '2026-08-12',
  reason: '',
  enabled: true,
  level: '项目级'
})

const tokens = [
  { name: '品牌主色', v: '#0066f2', var: '--ctms-primary' },
  { name: '品牌深色', v: '#0031a9', var: '--ctms-primary-dark' },
  { name: '主色浅底', v: '#e2edfe', var: '--ctms-primary-light' },
  { name: '成功', v: '#2a8018', var: '--ctms-success' },
  { name: '警告', v: '#d69e00', var: '--ctms-warning' },
  { name: '危险', v: '#a01838', var: '--ctms-danger' },
  { name: '信息（青）', v: '#007c85', var: '--ctms-info' },
  { name: '紫', v: '#8938f4', var: '--ctms-purple' },
  { name: '文字 1', v: '#24242d', var: '--ctms-text-1' },
  { name: '文字 2', v: '#50505b', var: '--ctms-text-2' },
  { name: '文字 3', v: '#898c95', var: '--ctms-text-3' },
  { name: '描边', v: '#cacdd3', var: '--ctms-border' },
  { name: '描边浅', v: '#e6e6e7', var: '--ctms-border-light' },
  { name: '表头底', v: '#dfe2e6', var: '--ctms-table-head' },
  { name: '页面底', v: '#f1f1f2', var: '--ctms-page-bg' }
]

const tableRows = [
  { no: 'CTMS-2026-001', name: '评价 CT-101 治疗晚期实体瘤的 I 期临床试验', dept: '肿瘤科', pi: '钱某', status: '进行中', type: 'success' },
  { no: 'CTMS-2026-002', name: 'ABX-102 联合标准治疗的随机、双盲、对照研究', dept: '血液科', pi: '秦某', status: '申报审核', type: 'info' },
  { no: 'CTMS-2026-003', name: '新型抗凝药在非瓣膜性房颤患者中的安全性研究', dept: '心内科', pi: '蒋某', status: '申报驳回', type: 'danger' },
  { no: 'CTMS-2026-004', name: 'CT-201 用于复发难治淋巴瘤的多中心临床研究', dept: '血液科', pi: '韩某', status: '未申报', type: 'warning' }
]
</script>

<template>
  <div class="sg-page">
    <!-- 顶栏版式件 -->
    <header class="ctms-topbar">
      <div style="display:flex;align-items:center;gap:24px">
        <strong style="font-size:15px;letter-spacing:.2px">CTMS 主题</strong>
        <nav class="ctms-topbar__nav">
          <button class="ctms-topbar__item is-active">设计令牌</button>
          <button class="ctms-topbar__item">组件</button>
          <button class="ctms-topbar__item">版式</button>
        </nav>
      </div>
      <span style="font-size:12px;opacity:.85">RP - 科研项目管理 规范</span>
    </header>

    <div class="sg-body">
      <h1 class="sg-h1">CTMS 主题样式清单</h1>
      <p class="sg-note">
        本页只引入 <code>element-plus/dist/index.css</code> + <code>src/styles/ctms-theme.css</code>，
        <b>不引原型里的 global.css</b> —— 用来证明主题层是自足的，可直接搬到正式项目。
      </p>

      <!-- 1. 令牌 -->
      <section class="sg-section">
        <h2 class="sg-h2">1. 设计令牌</h2>
        <div class="sg-swatches">
          <div v-for="t in tokens" :key="t.var" class="sg-swatch">
            <i :style="{ background: t.v }"></i>
            <div>
              <b>{{ t.name }}</b>
              <span>{{ t.v }} · {{ t.var }}</span>
            </div>
          </div>
        </div>
        <div class="sg-radius-row">
          <div class="sg-radius" style="border-radius:4px">控件 4</div>
          <div class="sg-radius" style="border-radius:8px">卡片 8</div>
          <div class="sg-radius" style="border-radius:14px">弹窗 14</div>
          <div class="sg-radius" style="border-radius:4px">标签 4</div>
        </div>
      </section>

      <!-- 2. 按钮 -->
      <section class="sg-section">
        <h2 class="sg-h2">2. 按钮</h2>
        <div class="sg-row">
          <el-button type="primary">主要按钮</el-button>
          <el-button>默认按钮</el-button>
          <el-button type="primary" plain>描边按钮</el-button>
          <el-button type="success">申请结题</el-button>
          <el-button type="danger">申请终止</el-button>
          <el-button type="primary" link>文字链接</el-button>
          <el-button type="danger" link>删除</el-button>
        </div>
        <div class="sg-row">
          <el-button type="primary" disabled>禁用主要</el-button>
          <el-button disabled>禁用默认</el-button>
          <el-button type="primary" size="small">小号</el-button>
          <el-button type="primary" size="large">大号</el-button>
        </div>
      </section>

      <!-- 3. 表单 -->
      <section class="sg-section">
        <h2 class="sg-h2">3. 表单</h2>
        <div class="sg-grid2">
          <el-form label-position="top">
            <el-form-item label="项目名称" required>
              <el-input v-model="form.name" placeholder="请输入项目名称" />
            </el-form-item>
            <el-form-item label="研究类型">
              <el-select v-model="form.type" style="width:100%">
                <el-option label="药物临床试验" value="药物临床试验" />
                <el-option label="医疗器械临床试验" value="医疗器械临床试验" />
              </el-select>
            </el-form-item>
            <el-form-item label="拟延期至" required>
              <el-date-picker v-model="form.date" type="date" style="width:100%" />
            </el-form-item>
            <el-form-item label="备注信息">
              <el-input v-model="form.reason" type="textarea" :rows="3" placeholder="请输入说明" />
            </el-form-item>
          </el-form>

          <el-form label-position="top">
            <el-form-item label="只读态（虚线描边 + 透明底）" required>
              <el-input model-value="儿童抽动障碍行为干预示范项目" disabled />
            </el-form-item>
            <el-form-item label="只读下拉">
              <el-select model-value="药物临床试验" disabled style="width:100%">
                <el-option label="药物临床试验" value="药物临床试验" />
              </el-select>
            </el-form-item>
            <el-form-item label="错误态" error="该字段不能为空" required>
              <el-input model-value="" placeholder="请输入" />
            </el-form-item>
            <el-form-item label="开关 / 单选">
              <div class="sg-inline">
                <el-switch v-model="form.enabled" active-text="已具备" inactive-text="待补充" />
                <el-radio-group v-model="form.level">
                  <el-radio value="项目级">项目级</el-radio>
                  <el-radio value="机构级">机构级</el-radio>
                </el-radio-group>
              </div>
            </el-form-item>
          </el-form>
        </div>
      </section>

      <!-- 4. 标签 -->
      <section class="sg-section">
        <h2 class="sg-h2">4. 标签 / 状态</h2>
        <div class="sg-row">
          <el-tag type="warning">未申报</el-tag>
          <el-tag type="primary">进行中</el-tag>
          <el-tag class="is-teal">申报审核</el-tag>
          <el-tag type="danger">申报驳回</el-tag>
          <el-tag class="is-teal">结题审核</el-tag>
          <el-tag type="info">已结题</el-tag>
          <el-tag class="is-purple">已终止</el-tag>
        </div>
        <div class="sg-row">
          <el-tag type="success" effect="plain">论文</el-tag>
          <el-tag type="primary" effect="plain">专著</el-tag>
          <el-tag class="is-orange" effect="plain">专利</el-tag>
          <el-tag class="is-purple" effect="plain">奖项</el-tag>
          <el-tag type="info" effect="plain">其它</el-tag>
        </div>
      </section>

      <!-- 5. 表格 -->
      <section class="sg-section">
        <h2 class="sg-h2">5. 表格</h2>
        <el-table data-ctms-table-id="ef5fe7b6-1" :data="tableRows" style="width:100%">
          <el-table-column prop="no" label="项目编号" width="150" />
          <el-table-column prop="name" label="项目名称" min-width="320" show-overflow-tooltip />
          <el-table-column prop="dept" label="专业科室" width="110" />
          <el-table-column prop="pi" label="PI" width="90" />
          <el-table-column label="状态" width="110">
            <template #default="s"><el-tag :type="s.row.type" size="small">{{ s.row.status }}</el-tag></template>
          </el-table-column>
          <el-table-column label="操作" width="90">
            <template #default><el-button type="primary" text  >查看</el-button></template>
          </el-table-column>
        </el-table>
        <div class="sg-pager">
          <el-pagination layout="total, sizes, prev, pager, next, jumper" :total="126" :page-size="10" />
        </div>
      </section>

      <!-- 6. 反馈 -->
      <section class="sg-section">
        <h2 class="sg-h2">6. 弹窗 / 抽屉 / 提示</h2>
        <div class="sg-row">
          <el-button type="primary" @click="dialogVisible = true">打开弹窗</el-button>
          <el-button @click="drawerVisible = true">打开抽屉</el-button>
        </div>
        <div class="sg-alerts">
          <el-alert type="info" :closable="false" title="信息提示：会议创建后为「草稿」，需发起审批。" />
          <el-alert type="warning" :closable="false" title="警告提示：3 项任务需处理（逾期 / 重大未关闭 / 待整改）。" />
          <el-alert type="error" :closable="false" title="错误提示：申报材料缺少伦理批件。" />
          <el-alert type="success" :closable="false" title="成功提示：已保存并提交。" />
        </div>
      </section>

      <!-- 7. 版式件 -->
      <section class="sg-section">
        <h2 class="sg-h2">7. 版式件</h2>

        <div class="ctms-pagehead" style="border:1px solid var(--ctms-border-light);border-radius:8px;margin-bottom:16px">
          <div>
            <h3 class="ctms-pagehead__title">课题管理</h3>
            <p class="ctms-pagehead__sub">共 24 个课题 · 进行中 8</p>
          </div>
          <div class="ctms-pagehead__actions">
            <el-button type="primary" plain>新建课题</el-button>
            <el-button type="primary">查询</el-button>
          </div>
        </div>

        <div class="ctms-segment" style="margin-bottom:16px">
          <button class="ctms-segment__item is-active">论文 8</button>
          <button class="ctms-segment__item">专著 1</button>
          <button class="ctms-segment__item">专利 5</button>
          <button class="ctms-segment__item">奖项 1</button>
        </div>

        <div class="ctms-card-grid">
          <div class="ctms-card">
            <h4 class="ctms-card__title">舒适护理模式在住院老年患者中的应用效果观察</h4>
            <p class="ctms-card__meta">2026/05/20 至 2026/12/20</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">
              <div class="ctms-statbox">
                <div class="ctms-statbox__label">状态</div>
                <div class="ctms-statbox__value">进行中</div>
              </div>
              <div class="ctms-statbox">
                <div class="ctms-statbox__label">距关闭</div>
                <div class="ctms-statbox__value">12 天</div>
              </div>
            </div>
          </div>
          <div class="ctms-card">
            <h4 class="ctms-card__title">ABX-102 联合标准治疗的随机、双盲、对照研究</h4>
            <p class="ctms-card__meta">2026/03/01 至 2026/11/30</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">
              <div class="ctms-statbox">
                <div class="ctms-statbox__label">状态</div>
                <div class="ctms-statbox__value">申报审核</div>
              </div>
              <div class="ctms-statbox">
                <div class="ctms-statbox__label">距关闭</div>
                <div class="ctms-statbox__value">86 天</div>
              </div>
            </div>
          </div>
        </div>

        <div class="ctms-section-title" style="margin-top:24px">申请内容</div>
        <div class="sg-empty-row">
          <div>
            <div class="sg-sub">el-empty（业务页实际用的，主题已统一）</div>
            <el-empty description="没有可显示的内容">
              <el-button type="primary" plain size="small">新建</el-button>
            </el-empty>
          </div>
          <div>
            <div class="sg-sub">.ctms-empty（主题自带的版式件）</div>
            <div class="ctms-empty">
              <div class="ctms-empty__art">▤</div>
              <div class="ctms-empty__title">没有可显示的内容</div>
              <div class="ctms-empty__desc">该选项卡下暂无记录</div>
              <el-button type="primary" plain size="small" style="margin-top:8px">新建</el-button>
            </div>
          </div>
        </div>
      </section>
    </div>

    <el-dialog v-model="dialogVisible" title="新建材料评审" width="620px">
      <!-- 故意写 label-width（左标签），主题层会自动纠正成「标签在上」 -->
      <el-form label-width="96px">
        <el-form-item label="项目名称" required>
          <el-input placeholder="请输入项目名称" />
        </el-form-item>
        <el-form-item label="申办方">
          <el-input placeholder="从档案选，或直接输入新单位" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="dialogVisible = false">提交</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="drawerVisible" title="合同详情" size="46%">
      <el-form label-width="96px">
        <el-form-item label="合同编号">
          <el-input model-value="HT-KX301-2026-01" disabled />
        </el-form-item>
      </el-form>
    </el-drawer>
  </div>
</template>

<style scoped>
.sg-page {
  min-height: 100vh;
  background: var(--ctms-page-bg);
  padding-bottom: 48px;
}
.sg-body {
  max-width: 1240px;
  margin: 0 auto;
  padding: 24px;
}
.sg-h1 {
  font-size: 20px;
  font-weight: 600;
  color: var(--ctms-text-1);
  margin: 0 0 8px;
}
.sg-note {
  font-size: 13px;
  color: var(--ctms-text-2);
  margin: 0 0 24px;
  line-height: 1.7;
}
.sg-note code {
  background: #fff;
  border: 1px solid var(--ctms-border-light);
  border-radius: 4px;
  padding: 1px 6px;
  font-size: 12px;
  color: var(--ctms-primary);
}
.sg-section {
  background: #fff;
  border: 1px solid var(--ctms-border-light);
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 16px;
}
.sg-h2 {
  font-size: 15px;
  font-weight: 600;
  color: var(--ctms-text-1);
  margin: 0 0 16px;
}
.sg-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}
.sg-row:last-child { margin-bottom: 0; }
.sg-grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 32px;
}
.sg-inline {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}
.sg-swatches {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}
.sg-swatch {
  display: flex;
  align-items: center;
  gap: 10px;
  border: 1px solid var(--ctms-border-light);
  border-radius: 6px;
  padding: 8px 10px;
}
.sg-swatch i {
  width: 32px;
  height: 32px;
  border-radius: 4px;
  flex: 0 0 32px;
  border: 1px solid rgba(0, 0, 0, 0.06);
}
.sg-swatch b {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: var(--ctms-text-1);
}
.sg-swatch span {
  font-size: 11px;
  color: var(--ctms-text-3);
}
.sg-radius-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.sg-radius {
  width: 120px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--ctms-primary-light);
  color: var(--ctms-primary);
  font-size: 13px;
}
.sg-pager {
  display: flex;
  justify-content: flex-end;
  padding-top: 12px;
}
.sg-empty-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.sg-sub {
  font-size: 12px;
  color: var(--ctms-text-3);
  margin-bottom: 4px;
}
.sg-alerts {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
