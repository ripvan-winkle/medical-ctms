<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { reactive, ref, watch, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Delete, UploadFilled, Document } from '@element-plus/icons-vue'
import {
  drugDictionary, drugMasterList, DRUG_LOCATIONS, DRUG_UNITS, expandCodeRange, parseFreeCodes
} from '../../../data/drugManagement.js'
import { userRows } from '../../../data/platformManagement.js'
import { projectRows } from '../../../data/projectManagement.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({ modelValue: Boolean, project: { type: Object, default: null }, allowed: { type: Boolean, default: false } })
const emit = defineEmits(['update:modelValue', 'save'])

/* ---------- 递送信息（表头） ---------- */
const form = reactive({
  deliveryNo: '',
  carrier: '',
  tempRecord: '合格',
  eta: '',
  deliverer: '',
  projectNo: 'CTMS-2026-001',
  projectName: 'CT-101实体瘤I期'
})

/* ---------- 药品明细 ---------- */
const items = ref([])
const { markBaseline } = useFormLeaveGuard(() => ({ form, items: items.value }), () => props.modelValue, () => {})
defineExpose({ markSaved: markBaseline })

function blankItem() {
  return {
    masterId: '', drugId: '', drug: '', englishName: '', brandName: '', spec: '', dose: '', drugType: '',
    batch: '', produceDate: '', expireDate: '', unit: '瓶', storageTemp: '', location: '',
    // 预警阈值：临期剩余天数 / 库存下限（低于则预警）
    expireWarnDays: 90, minStock: 10,
    hasCode: false, codeMode: 'rule',
    codeStart: '', codeEnd: '', freeCodes: '', codes: [],
    qty: 0, attachments: []
  }
}
function addItem() { items.value.push(blankItem()) }
function removeItem(i) { items.value.splice(i, 1) }

/** 有编码药物：根据编码区自动算数量（规则区展开 / 自由区解析）；无编码用填写数量 */
function calcQty(it) {
  if (!it.hasCode) return Number(it.qty) || 0
  return it.codeMode === 'rule'
    ? expandCodeRange(it.codeStart, it.codeEnd).length
    : parseFreeCodes(it.freeCodes).length
}
function codesOf(it) {
  if (!it.hasCode) return []
  return it.codeMode === 'rule' ? expandCodeRange(it.codeStart, it.codeEnd) : parseFreeCodes(it.freeCodes)
}

/* ---------- 项目 / 药品字典 ---------- */
const projectOptions = computed(() => projectRows.map(p => ({ no: p.projectNo, label: `${p.name}（${p.projectNo}）` })))
const projectNameOf = p => p?.shortName || p?.name || p?.projectName || ''
function onProjectChange(no) {
  form.projectName = projectNameOf(projectRows.find(x => x.projectNo === no))
  form.deliverer = ''
}
/** 药品（按通用名去重后的 master 列表）——先选药品，再选规格 */
const drugMasters = computed(() => drugMasterList().filter(m => m.base.status === '启用'))

/** 该药品下可选的具体规格（一条 = 字典的一条 DD-xxx） */
function specsOf(masterId) {
  if (!masterId) return []
  return drugDictionary.filter(d => d.masterId === masterId && d.status === '启用')
}

/** 选择药品（通用名）：带出基础信息，清空已选规格；单规格药品自动选中唯一规格 */
function onMasterChange(it, masterId) {
  const m = drugMasters.value.find(x => x.masterId === masterId)
  if (!m) return
  it.masterId = masterId
  it.drugId = ''
  it.drug = m.base.genericName
  it.englishName = m.base.englishName
  it.brandName = m.base.brandName
  it.drugType = m.base.drugType
  it.storageTemp = m.base.storageTemp || ''
  // 入库默认货架：需冷藏/冷冻的入冷藏柜，其余入 GCP 药房（机构管理员审核时可改）
  it.location = /冷藏|冷冻/.test(m.base.storageTemp || '') ? '冷藏柜-C02' : 'GCP药房-B01'
  it.spec = ''
  it.dose = ''
  const specs = specsOf(masterId)
  it.unit = specs[0]?.unit || it.unit || '瓶'
  // 单规格药品：自动选中该规格，省一步操作
  if (specs.length === 1) onSpecChange(it, specs[0].id)
}

/** 选择具体规格：带出规格 / 剂量 / 单位 */
function onSpecChange(it, drugId) {
  const d = drugDictionary.find(x => x.id === drugId)
  if (!d) return
  it.drugId = drugId
  it.spec = d.spec
  it.dose = d.dose
  it.unit = d.unit || it.unit || '瓶'
}

/* ---------- 递送人（CRA / 申办方侧） ---------- */
const craUsers = computed(() => {
  const pn = form.projectNo
  const inProject = u => (u.projectRoles || []).find(p => p.projectId === pn)?.roles || []
  const matched = userRows.filter(u => inProject(u).includes('CRA') || /CRO|申办|SMO/i.test(u.company || ''))
  const mapped = matched.map(u => {
    const roles = inProject(u)
    const head = roles.slice(0, 2).join('/')
    return { value: `${u.name}（${u.account}）`, label: roles.length ? `${u.name}（${head}）` : `${u.name}（${u.company || '申办方'}）` }
  })
  if (mapped.length) return mapped
  // 兜底：项目内无 CRA 时，全院 CRA 角色用户
  return userRows
    .filter(u => (u.projectRoles || []).some(p => (p.roles || []).includes('CRA')))
    .map(u => ({ value: `${u.name}（${u.account}）`, label: `${u.name}（CRA）` }))
})

/* ---------- 附件 ---------- */
function detectType(name) {
  if (/COA|药检|QC|检验/i.test(name)) return '药检报告'
  if (/temp|温度|冷链/i.test(name)) return '运输温度报告'
  if (/破损|偏差|隔离|异常/i.test(name)) return '偏差说明'
  return '随货附件'
}
function addAttach(it, file) {
  it.attachments.push({ name: file.name, type: detectType(file.name) })
}
function removeAttach(it, i) { it.attachments.splice(i, 1) }

/* ---------- 打开时重置 ---------- */
watch(() => props.modelValue, value => {
  if (!value) return
  const dp = props.project || projectRows[0] || null
  Object.assign(form, {
    deliveryNo: `SH-${Date.now().toString().slice(-8)}`,
    carrier: '',
    tempRecord: '合格',
    eta: '',
    deliverer: '',
    projectNo: dp?.projectNo || '',
    projectName: projectNameOf(dp)
  })
  items.value = [blankItem()]
  markBaseline()
}, { immediate: true })

/* ---------- 保存并递交审核 ---------- */
function save() {
  if (!props.allowed) return ElMessage.warning('项目或角色已变化，请重新打开递送单')
  if (!form.projectNo) return ElMessage.warning('请选择所属项目')
  if (!form.carrier) return ElMessage.warning('请填写承运方式 / 承运商')
  if (!form.deliverer || craUsers.value.filter(user => user.value === form.deliverer).length !== 1) return ElMessage.warning('请选择当前项目的递送人（CRA）')
  if (!form.eta) return ElMessage.warning('请填写预计到货日期')
  if (!items.value.length) return ElMessage.warning('请至少新增一条药品明细')

  for (const it of items.value) {
    if (!it.masterId || !it.drugId || !it.batch || !it.expireDate || !it.unit || !it.location) {
      return ElMessage.warning('每条明细需完整填写：药品 / 规格 / 批号 / 有效期 / 单位 / 库存位置')
    }
    const q = calcQty(it)
    if (q <= 0) {
      return ElMessage.warning(it.hasCode
        ? `「${it.drug} ${it.batch}」编码区未生成有效编码，请检查起止编码或自由编码`
        : `「${it.drug} ${it.batch}」递送数量必须大于 0`)
    }
  }

  const payload = {
    ...form,
    items: items.value.map(it => ({
      masterId: it.masterId, drugId: it.drugId, drug: it.drug, englishName: it.englishName, brandName: it.brandName,
      spec: it.spec, dose: it.dose, drugType: it.drugType, batch: it.batch,
      produceDate: it.produceDate, expireDate: it.expireDate, unit: it.unit,
      storageTemp: it.storageTemp, location: it.location,
      expireWarnDays: Number(it.expireWarnDays) || 90, minStock: Number(it.minStock) || 0,
      hasCode: it.hasCode, codeMode: it.codeMode, codeStart: it.codeStart, codeEnd: it.codeEnd, codes: codesOf(it), qty: calcQty(it),
      attachments: it.attachments.map(a => ({ ...a }))
    }))
  }
  emit('save', payload)
}
</script>

<template>
  <PageFrame kind="workspace" class="recv-page">
    <PageHeader title="药品递送单（入库登记）"><template #back><PageBackButton @click="$emit('update:modelValue', false)">返回药品接收</PageBackButton></template></PageHeader>
    <el-alert v-if="!allowed" title="项目或角色已变化，草稿已保留" type="warning" :closable="false" />
    <div v-show="allowed" class="recv-dialog">
      <!-- 递送信息 -->
      <div class="recv-section">
        <div class="recv-sec-title"><span>递送信息</span><em>保存后递交有权限的人员审核</em></div>
        <div class="form-grid-2">
          <el-form-item label="递送单号"><el-input v-model="form.deliveryNo" disabled /></el-form-item>
          <el-form-item v-if="!project" label="所属项目" required>
            <el-select v-model="form.projectNo" filterable placeholder="选择项目" style="width:100%" @change="onProjectChange">
              <el-option v-for="p in projectOptions" :key="p.no" :label="p.label" :value="p.no" />
            </el-select>
          </el-form-item>
          <el-form-item label="承运方式/承运商" required>
            <el-input v-model="form.carrier" placeholder="如 顺丰医药冷链 / 申办方专车" />
          </el-form-item>
          <el-form-item label="运输温度记录" required>
            <el-select v-model="form.tempRecord" style="width:100%">
              <el-option label="合格（全程符合储存条件）" value="合格" />
              <el-option label="异常待确认" value="异常待确认" />
            </el-select>
          </el-form-item>
          <el-form-item label="预计到货日期" required>
            <el-date-picker v-model="form.eta" type="date" value-format="YYYY-MM-DD" style="width:100%" />
          </el-form-item>
          <el-form-item label="递送人（CRA）" required>
            <el-select v-model="form.deliverer" filterable placeholder="选择递送人（CRA）" style="width:100%">
              <el-option v-for="u in craUsers" :key="u.value" :label="u.label" :value="u.value" />
            </el-select>
          </el-form-item>
        </div>
      </div>

      <!-- 药品明细 -->
      <div class="recv-section">
        <div class="recv-sec-title">
          <span>药品明细</span>
          <em>每行一个批号；有编码药物按编码区自动算数量，发放单位会沿用递送单位</em>
          <el-button type="primary" :icon="Plus" size="small" @click="addItem">新增明细</el-button>
        </div>

        <div v-for="(it, i) in items" :key="i" class="recv-item">
          <div class="recv-item-head">
            <b>明细 {{ i + 1 }}</b>
            <span class="recv-spacer" />
            <el-button v-if="items.length > 1" text type="danger" :icon="Delete" size="small" @click="removeItem(i)">删除</el-button>
          </div>

          <div class="form-grid-2">
            <el-form-item label="药品" required>
              <el-select v-model="it.masterId" filterable placeholder="从药品字典选择（通用名）" style="width:100%" @change="id => onMasterChange(it, id)">
                <el-option
                  v-for="m in drugMasters"
                  :key="m.masterId"
                  :label="`${m.base.genericName} · ${m.base.brandName}${m.specs.length > 1 ? `（${m.specs.length} 个规格）` : ''}`"
                  :value="m.masterId"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="规格" required>
              <el-select
                v-model="it.drugId"
                filterable
                :disabled="!it.masterId"
                :placeholder="it.masterId ? '选择规格' : '请先选药品'"
                style="width:100%"
                @change="id => onSpecChange(it, id)"
              >
                <el-option v-for="s in specsOf(it.masterId)" :key="s.id" :label="`${s.spec}（${s.id}）`" :value="s.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="生产批号" required><el-input v-model="it.batch" placeholder="如 KX261001" /></el-form-item>
            <el-form-item label="单位" required>
              <el-select v-model="it.unit" filterable allow-create default-first-option placeholder="最小单位" style="width:100%">
                <el-option v-for="u in DRUG_UNITS" :key="u" :label="u" :value="u" />
              </el-select>
            </el-form-item>
            <el-form-item label="生产日期"><el-date-picker v-model="it.produceDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
            <el-form-item label="有效期" required><el-date-picker v-model="it.expireDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
            <el-form-item label="临期预警">
              <div class="recv-warn-field">
                <el-input-number v-model="it.expireWarnDays" :min="1" :precision="0" :controls="false" placeholder="天数" class="recv-warn-num" />
                <span class="recv-warn-unit">天内预警</span>
              </div>
            </el-form-item>
            <el-form-item label="库存预警">
              <div class="recv-warn-field">
                <el-input-number v-model="it.minStock" :min="0" :precision="0" :controls="false" placeholder="数量" class="recv-warn-num" />
                <span class="recv-warn-unit">以下预警</span>
              </div>
            </el-form-item>
            <el-form-item label="保存温度及条件">
              <el-input v-model="it.storageTemp" placeholder="选药品后自动带出储存条件" />
            </el-form-item>
            <el-form-item label="入库货架" required>
              <el-select v-model="it.location" filterable allow-create default-first-option placeholder="审核入库时指定位置" style="width:100%">
                <el-option v-for="loc in DRUG_LOCATIONS" :key="loc" :label="loc" :value="loc" />
              </el-select>
            </el-form-item>
          </div>

          <!-- 有编码 / 无编码 -->
          <div class="recv-code">
            <el-switch v-model="it.hasCode" active-text="有编码（一物一码）" inactive-text="无编码" />
            <template v-if="it.hasCode">
              <el-radio-group v-model="it.codeMode" size="small" style="margin-left:16px">
                <el-radio-button value="rule">规则编码区</el-radio-button>
                <el-radio-button value="free">自由编码区</el-radio-button>
              </el-radio-group>
              <template v-if="it.codeMode === 'rule'">
                <el-input v-model="it.codeStart" placeholder="起始编码，如 KX261001-001" style="width:200px;margin-left:12px" />
                <span class="recv-tilde">~</span>
                <el-input v-model="it.codeEnd" placeholder="结束编码，如 KX261001-120" style="width:200px" />
              </template>
              <template v-else>
                <el-input v-model="it.freeCodes" type="textarea" :rows="2" placeholder="每行一个编码，或用逗号分隔" style="width:420px;margin-left:12px" />
              </template>
              <span class="recv-code-qty">自动数量：<b>{{ calcQty(it) }}</b> {{ it.unit }}</span>
            </template>
            <template v-else>
              <span class="recv-code-qty" style="margin-left:16px">递送数量：</span>
              <el-input-number v-model="it.qty" :min="0" style="width:140px" />
              <span class="recv-code-qty">{{ it.unit }}</span>
            </template>
          </div>

          <!-- 附件 -->
          <div class="recv-attach">
            <el-upload :auto-upload="false" :show-file-list="false" :on-change="(f) => addAttach(it, f)" accept=".pdf,.jpg,.jpeg,.png,.xlsx,.xls">
              <el-button :icon="UploadFilled" size="small">添加附件</el-button>
            </el-upload>
            <span class="recv-attach-hint">药检报告（COA）/ 运输温度报告等随货资料；仅记录文件名，文件内容不会上传或保存。</span>
            <div v-if="it.attachments.length" class="recv-attach-list">
              <span v-for="(a, ai) in it.attachments" :key="ai" class="recv-attach-chip">
                <el-icon><Document /></el-icon><span class="recv-attach-name">{{ a.name }}</span>
                <el-tag size="small" effect="plain">{{ a.type }}</el-tag>
                <el-button text type="danger" size="small" :aria-label="`删除附件 ${a.name}`" @click="removeAttach(it, ai)">×</el-button>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="recv-total">
        明细合计：<b>{{ items.reduce((s, it) => s + calcQty(it), 0) }}</b> 件（{{ items.length }} 个批号）
      </div>
    </div>

    <footer class="recv-actions" v-show="allowed">
      <el-button @click="$emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" @click="save">保存并递交审核</el-button>
    </footer>
  </PageFrame>
</template>

<style scoped>
.recv-page { min-width: 0; height: 100%; overflow: auto; background: var(--ctms-page-bg); }
.recv-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
.recv-section { background: #fafafa; border: 1px solid #ececef; border-radius: 6px; padding: 12px 14px; margin-bottom: 14px; }
.recv-sec-title { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.recv-sec-title > span { font-size: 13px; font-weight: 600; color: #24242d; }
.recv-sec-title > em { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); font-style: normal; }
.recv-sec-title .el-button { margin-left: auto; }

.form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 18px; }
@media (max-width: 767px) {
  .form-grid-2 { grid-template-columns: minmax(0, 1fr); }
  .form-grid-2 :deep(.el-form-item) { display: block; }
  .form-grid-2 :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; }
  .form-grid-2 :deep(.el-form-item__content) { margin-left: 0 !important; }
  .recv-sec-title { flex-wrap: wrap; }
}
@media (max-width: 767px) { .recv-code :deep(.el-input), .recv-code :deep(.el-textarea) { width: 100% !important; max-width: 100%; margin-left: 0 !important; } }
.form-grid-2 :deep(.el-form-item) { margin-bottom: 12px; }

.recv-item { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; margin-bottom: 12px; }
.recv-item-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.recv-item-head b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #2f6bed; }
.recv-spacer { flex: 1; }

.recv-code { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 8px 0 4px; border-top: 1px dashed #ececef; margin-top: 4px; }
.recv-tilde { color: var(--ctms-text-2); padding: 0 4px; }
.recv-code-qty { font-size: 12px; color: #50505b; }
.recv-code-qty b { color: #24242d; font-size: 14px; }

.recv-attach { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; padding-top: 8px; }
.recv-attach-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }

/* 预警阈值：数值 + 单位后缀 */
.recv-warn-field { display: flex; align-items: center; gap: 6px; width: 100%; }
.recv-warn-num { flex: 1; min-width: 0; width: 100%; }
.recv-warn-num :deep(.el-input) { width: 100%; }
.recv-warn-unit { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); white-space: nowrap; flex-shrink: 0; }
.recv-attach-list { display: flex; flex-wrap: wrap; gap: 8px; width: 100%; }
.recv-attach-chip { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; max-width: 100%; background: #f2f5fb; border: 1px solid #dde5f3; border-radius: 4px; padding: 2px 8px; font-size: 12px; color: #3a4a63; }
.recv-attach-name { min-width: 0; overflow-wrap: anywhere; }

.recv-total { text-align: right; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #50505b; padding: 2px 4px 6px; }
.recv-total b { color: #24242d; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
</style>
