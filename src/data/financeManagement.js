export const financeSubjectRows = [
  { id: 1, code: 'FEE-001', name: '研究者观察费', enabled: true, remark: '研究者开展临床观察及相关研究工作费用' },
  { id: 2, code: 'FEE-002', name: '试验参与者补贴', enabled: true, remark: '试验参与者交通、误工等补贴费用' },
  { id: 3, code: 'FEE-003', name: '检查费', enabled: true, remark: '方案规定的临床检查相关费用' },
  { id: 4, code: 'FEE-004', name: '机构管理费', enabled: true, remark: '临床试验机构管理相关费用' },
  { id: 5, code: 'FEE-005', name: '药品管理费', enabled: true, remark: '试验用药接收、储存、发放及回收管理费用' },
  { id: 6, code: 'FEE-006', name: '其他费用', enabled: true, remark: '合同约定的其他项目支出' }
]

export const financeProjectRows = [
  { projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', sponsor: '华**医药有限公司', cro: '凯**医药科技', pi: '钱某' },
  { projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', sponsor: '明泰医药', cro: '康研临床研究', pi: '蒋某' },
  { projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤研究', sponsor: '融远制药', cro: '泰和临床', pi: '韩某' },
  { projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', sponsor: '新源生物', cro: '思远临床', pi: '李某' }
]

export const financeContractRows = [
  {
    id: 101, projectNo: 'CTMS-2026-001', contractNo: 'HT-KX301-2026-01', contractName: 'CT-101临床试验研究合同',
    contractType: '主合同', initiator: '华**医药有限公司', initiatorType: '申办方', amount: 3200000,
    submittedAt: '2026-05-26', approvedAt: '2026-06-10', status: '已生效', institutionKeeper: '机构办公室',
    approvalOpinion: '合同条款及预算审核通过。', archiveStatus: '已归档', archivedAt: '2026-06-12', parentContractId: null,
    budgetItems: [
      { code: 'FEE-001', name: '研究者观察费', amount: 1120000, remark: '按试验参与者访视及完成情况结算' },
      { code: 'FEE-002', name: '试验参与者补贴', amount: 480000, remark: '交通、误工及访视补贴' },
      { code: 'FEE-003', name: '检查费', amount: 720000, remark: '方案内实验室及影像检查' },
      { code: 'FEE-004', name: '机构管理费', amount: 640000, remark: '按合同金额比例计提' },
      { code: 'FEE-005', name: '药品管理费', amount: 160000, remark: '药房管理相关费用' },
      { code: 'FEE-006', name: '其他费用', amount: 80000, remark: '不可预见的合同内合理费用' }
    ],
    paymentPlans: [
      { stage: '首付款', condition: '合同生效且中心启动', amount: 1200000, plannedDate: '2026-06-18', status: '已到账' },
      { stage: '第二期', condition: '首批试验参与者完成入组', amount: 1300000, plannedDate: '2026-08-15', status: '已到账' },
      { stage: '第三期', condition: '入组达到计划50%', amount: 500000, plannedDate: '2026-10-30', status: '待到账' },
      { stage: '尾款', condition: '中心关闭及资料完整', amount: 200000, plannedDate: '2027-02-28', status: '未到期' }
    ],
    attachments: [
      { name: 'KX301_临床试验研究合同_盖章版.pdf', type: '最终合同', uploadedAt: '2026-06-12 09:30' },
      { name: 'KX301_合同预算明细.xlsx', type: '预算附件', uploadedAt: '2026-06-12 09:31' },
      { name: 'KX301_合同审批单.pdf', type: '审批资料', uploadedAt: '2026-06-12 09:32' }
    ]
  },
  {
    id: 106, projectNo: 'CTMS-2026-001', contractNo: 'HT-KX301-2026-01-A1', contractName: 'CT-101临床试验补充协议（一）',
    contractType: '补充协议', initiator: '华**医药有限公司', initiatorType: '申办方', amount: 280000,
    submittedAt: '2026-08-05', approvedAt: '2026-08-12', status: '已生效', institutionKeeper: '机构办公室',
    approvalOpinion: '新增影像及中心实验室预算，同意执行。', archiveStatus: '已归档', archivedAt: '2026-08-13', parentContractId: 101,
    budgetItems: [
      { code: 'FEE-003', name: '检查费', amount: 220000, remark: '增加疗效评价影像及中心实验室检查' },
      { code: 'FEE-006', name: '其他费用', amount: 60000, remark: '样本物流及数据处理费用' }
    ],
    paymentPlans: [
      { stage: '补充协议款', condition: '补充协议生效', amount: 280000, plannedDate: '2026-09-15', status: '待到账' }
    ],
    attachments: [
      { name: 'KX301_补充协议一_盖章版.pdf', type: '补充协议', uploadedAt: '2026-08-13 10:20' },
      { name: '新增检查预算说明.xlsx', type: '预算附件', uploadedAt: '2026-08-13 10:21' }
    ]
  },
  {
    id: 105, projectNo: 'CTMS-2026-001', contractNo: 'HT-KX301-2026-02', contractName: 'CT-101临床试验补充协议（二）',
    contractType: '补充协议', initiator: '凯**医药科技', initiatorType: 'CRO', amount: 480000,
    submittedAt: '2026-09-02', approvedAt: '', status: '待机构审批', institutionKeeper: '机构办公室', approvalOpinion: '',
    archiveStatus: '未归档', archivedAt: '', parentContractId: 101,
    budgetItems: [
      { code: 'FEE-001', name: '研究者观察费', amount: 180000, remark: '延长随访周期新增研究者工作量' },
      { code: 'FEE-002', name: '试验参与者补贴', amount: 120000, remark: '延长随访新增补贴' },
      { code: 'FEE-003', name: '检查费', amount: 180000, remark: '新增安全性检查项目' }
    ],
    paymentPlans: [
      { stage: '协议生效款', condition: '补充协议审批生效', amount: 480000, plannedDate: '2026-10-15', status: '待审批' }
    ],
    attachments: [
      { name: 'KX301_补充协议二_草案.pdf', type: '合同草案', uploadedAt: '2026-09-02 11:10' },
      { name: '延长随访预算测算.xlsx', type: '预算附件', uploadedAt: '2026-09-02 11:12' }
    ]
  },
  { id: 102, projectNo: 'CTMS-2026-003', contractNo: 'HT-AC-2026-03', contractName: '新型抗凝药临床研究合同', contractType: '主合同', initiator: '康研临床研究', initiatorType: 'CRO', amount: 1860000, submittedAt: '2026-04-12', approvedAt: '2026-04-25', status: '已生效', institutionKeeper: '机构办公室', approvalOpinion: '审核通过，按合同预算执行。', archiveStatus: '已归档', budgetItems: [], paymentPlans: [], attachments: [] },
  { id: 103, projectNo: 'CTMS-2026-004', contractNo: 'HT-RC88-2025-08', contractName: 'CT-201多中心临床研究合同', contractType: '主合同', initiator: '融远制药', initiatorType: '申办方', amount: 2450000, submittedAt: '2025-11-02', approvedAt: '2025-11-15', status: '已生效', institutionKeeper: '机构办公室', approvalOpinion: '审核通过。', archiveStatus: '已归档', budgetItems: [], paymentPlans: [], attachments: [] },
  { id: 104, projectNo: 'CTMS-2026-005', contractNo: 'HT-V21-2026-02', contractName: '疫苗 A 临床试验研究合同', contractType: '主合同', initiator: '思远临床', initiatorType: 'CRO', amount: 4100000, submittedAt: '2026-07-20', approvedAt: '', status: '待机构审批', institutionKeeper: '机构办公室', approvalOpinion: '', archiveStatus: '未归档', budgetItems: [], paymentPlans: [], attachments: [] }
]

export const financeIncomeRows = [
  { id: 201, projectNo: 'CTMS-2026-001', contractId: 101, incomeNo: 'IN-20260618-001', date: '2026-06-18', payer: '华**医药有限公司', amount: 1200000, voucherFile: 'KX301_首付款到款凭证.pdf', invoiceFile: 'KX301_首付款电子发票.pdf', invoiceNo: 'FP20260618001', remark: '合同首付款', operator: '财务人员' },
  { id: 206, projectNo: 'CTMS-2026-001', contractId: 101, incomeNo: 'IN-20260715-006', date: '2026-07-15', payer: '华**医药有限公司', amount: 500000, voucherFile: 'KX301_中心启动款凭证.pdf', invoiceFile: 'KX301_启动款发票.pdf', invoiceNo: 'FP20260715006', remark: '中心启动及首批试验参与者入组款', operator: '财务人员' },
  { id: 202, projectNo: 'CTMS-2026-001', contractId: 101, incomeNo: 'IN-20260822-009', date: '2026-08-22', payer: '华**医药有限公司', amount: 800000, voucherFile: 'KX301_二期款到款凭证.pdf', invoiceFile: 'KX301_二期款电子发票.pdf', invoiceNo: 'FP20260822009', remark: '二期进度款', operator: '财务人员' },
  { id: 207, projectNo: 'CTMS-2026-001', contractId: 101, incomeNo: 'IN-20260902-014', date: '2026-09-02', payer: '凯**医药科技', amount: 320000, voucherFile: 'KX301_第三期款凭证.pdf', invoiceFile: 'KX301_第三期款发票.pdf', invoiceNo: 'FP20260902014', remark: '第三期进度款', operator: '财务人员' },
  { id: 203, projectNo: 'CTMS-2026-003', contractId: 102, incomeNo: 'IN-20260512-003', date: '2026-05-12', payer: '明泰医药', amount: 900000, voucherFile: 'AC_首付款凭证.pdf', invoiceFile: 'AC_电子发票.pdf', invoiceNo: 'FP20260512003', remark: '合同首付款', operator: '财务人员' },
  { id: 204, projectNo: 'CTMS-2026-004', contractId: 103, incomeNo: 'IN-20260118-006', date: '2026-01-18', payer: '融远制药', amount: 1800000, voucherFile: 'RC88_到款凭证.pdf', invoiceFile: 'RC88_电子发票.pdf', invoiceNo: 'FP20260118006', remark: '项目经费入账', operator: '财务人员' },
  { id: 205, projectNo: 'CTMS-2026-005', contractId: 104, incomeNo: 'IN-20260828-012', date: '2026-08-28', payer: '新源生物', amount: 300000, voucherFile: 'V21_预付款凭证.pdf', invoiceFile: 'V21_预付款电子发票.pdf', invoiceNo: 'FP20260828012', remark: '预付款', operator: '财务人员' }
]

export const financeExpenseRows = [
  { id: 301, projectNo: 'CTMS-2026-001', contractId: 101, expenseNo: 'OUT-20260818-021', date: '2026-08-18', subjectCode: 'FEE-001', subject: '研究者观察费', payee: 'CT-101研究团队', amount: 128000, applicant: '赵某', status: '已支付', approvalOpinion: '核对工作量及预算后同意支付。', approvedAt: '2026-08-20 14:10', reimbursementNo: 'BX-KX301-0820-01', remark: '第二季度研究者观察费' },
  { id: 302, projectNo: 'CTMS-2026-001', contractId: 101, expenseNo: 'OUT-20260830-028', date: '2026-08-30', subjectCode: 'FEE-002', subject: '试验参与者补贴', payee: '试验参与者补贴批次08', amount: 53600, applicant: '赵某', status: '已支付', approvalOpinion: '试验参与者访视记录核对无误。', approvedAt: '2026-09-01 09:25', reimbursementNo: 'BX-KX301-0901-03', remark: '8月试验参与者交通补贴' },
  { id: 307, projectNo: 'CTMS-2026-001', contractId: 101, expenseNo: 'OUT-20260903-041', date: '2026-09-03', subjectCode: 'FEE-002', subject: '试验参与者补贴', payee: '试验参与者补贴批次09-01', amount: 28600, applicant: '赵某', status: '待审批', approvalOpinion: '', approvedAt: '', reimbursementNo: '', remark: 'S001-018 至 S001-023 访视交通及误工补贴' },
  { id: 308, projectNo: 'CTMS-2026-001', contractId: 106, expenseNo: 'OUT-20260903-042', date: '2026-09-03', subjectCode: 'FEE-003', subject: '检查费', payee: '医学检验中心', amount: 46200, applicant: '陈某', status: '待审批', approvalOpinion: '', approvedAt: '', reimbursementNo: '', remark: '补充协议新增实验室检查费用' },
  { id: 309, projectNo: 'CTMS-2026-001', contractId: 101, expenseNo: 'OUT-20260902-039', date: '2026-09-02', subjectCode: 'FEE-001', subject: '研究者观察费', payee: 'CT-101研究团队', amount: 76000, applicant: '赵某', status: '待审批', approvalOpinion: '', approvedAt: '', reimbursementNo: '', remark: '8月研究者观察费第二批' },
  { id: 310, projectNo: 'CTMS-2026-001', contractId: 106, expenseNo: 'OUT-20260725-013', date: '2026-07-25', subjectCode: 'FEE-003', subject: '检查费', payee: '影像中心', amount: 98500, applicant: '赵某', status: '已支付', approvalOpinion: '与补充协议影像检查清单一致。', approvedAt: '2026-07-27 10:18', reimbursementNo: 'BX-KX301-0727-02', remark: '疗效评价影像检查费' },
  { id: 311, projectNo: 'CTMS-2026-001', contractId: 101, expenseNo: 'OUT-20260630-008', date: '2026-06-30', subjectCode: 'FEE-004', subject: '机构管理费', payee: '临床试验机构', amount: 160000, applicant: '机构财务', status: '已支付', approvalOpinion: '按合同约定比例计提。', approvedAt: '2026-07-01 15:40', reimbursementNo: 'BX-KX301-0701-01', remark: '首期机构管理费' },
  { id: 312, projectNo: 'CTMS-2026-001', contractId: 101, expenseNo: 'OUT-20260810-018', date: '2026-08-10', subjectCode: 'FEE-005', subject: '药品管理费', payee: '临床试验药房', amount: 42000, applicant: '赵某', status: '审批通过', approvalOpinion: '药品管理记录完整，同意。', approvedAt: '2026-08-11 09:15', reimbursementNo: 'BX-KX301-0811-01', remark: '第二季度药品管理费用' },
  { id: 303, projectNo: 'CTMS-2026-003', contractId: 102, expenseNo: 'OUT-20260901-031', date: '2026-09-01', subjectCode: 'FEE-002', subject: '试验参与者补贴', payee: '试验参与者补贴批次09', amount: 18600, applicant: '吴某', status: '待审批', approvalOpinion: '', approvedAt: '', reimbursementNo: '', remark: '9月第一批试验参与者补贴' },
  { id: 304, projectNo: 'CTMS-2026-003', contractId: 102, expenseNo: 'OUT-20260812-017', date: '2026-08-12', subjectCode: 'FEE-003', subject: '检查费', payee: '医学检验中心', amount: 74200, applicant: '吴某', status: '已支付', approvalOpinion: '检查项目与方案一致，同意支付。', approvedAt: '2026-08-14 11:35', reimbursementNo: 'BX-AC-0814-02', remark: '方案规定检查费用' },
  { id: 305, projectNo: 'CTMS-2026-004', contractId: 103, expenseNo: 'OUT-20260829-025', date: '2026-08-29', subjectCode: 'FEE-001', subject: '研究者观察费', payee: 'CT-201研究团队', amount: 64000, applicant: '褚某', status: '已支付', approvalOpinion: '同意。', approvedAt: '2026-08-30 10:06', reimbursementNo: 'BX-RC88-0830-01', remark: '阶段性研究观察费' },
  { id: 306, projectNo: 'CTMS-2026-005', contractId: 104, expenseNo: 'OUT-20260902-034', date: '2026-09-02', subjectCode: 'FEE-004', subject: '机构管理费', payee: '临床试验机构', amount: 30000, applicant: '施某', status: '待审批', approvalOpinion: '', approvedAt: '', reimbursementNo: '', remark: '项目启动阶段管理费' }
]
