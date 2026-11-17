import { reactive } from 'vue'
import { subjectRows } from './subjectManagement.js'
import { subjectFolders } from './subjectFiles.js'

/**
 * 文档库 —— **项目文件（TMF + ISF）的单一数据源**
 *
 * 项目节点下的目录分两套「文件体系」（用 `scope` 区分）：
 *  - 无 `scope`（01~08 项目目录）= **TMF 试验主文件**
 *  - `scope: 'isf'`（「研究者文件夹（ISF）」子树）= **中心研究者文件夹**
 * ⇒ 取文件时用 `projectFilesOf(library, projectNo, { scope })`，别直接扁平化整棵子树，
 *    否则 ISF 文件会被算进「TMF 完整率」。
 *
 * ⚠️ 必须是 `reactive`：远程监查的文件夹维护直接读写这棵树，
 *    普通数组上改字段**不会触发重渲染**（本仓库踩过）。
 *    文件管理和远程监查共用这棵会话树；机构及参与者引用区仍由页面限制为只读。
 */
/**
 * 生成「试验参与者文件夹」子树：**一位试验参与者一个文件夹**。
 *
 * 数据源直接取试验参与者侧 —— 名单来自 `subjectRows`，目录与文件来自 `subjectFolders`，
 * **不在这里另存一份**。这样试验参与者管理里增删目录/文件，文档管理这边自动同步，
 * 不会出现「两棵树各说各话」。
 *
 * 说明：试验参与者文件夹只承载**源文件**（ICF、检验报告等），与 01~08 的 TMF 目录
 * 是两套体系；故不设 `scope: 'isf'`，也不参与 TMF 完整率统计。
 */
function buildSubjectFolderTree(projectNo) {
  return subjectRows
    .filter(row => row.projectNo === projectNo)
    .map(row => ({
      id: `kx-subj-${row.screenNo}`,
      name: `${row.screenNo} ${row.name}`,
      nodeType: 'folder',
      category: '试验参与者目录',
      subject: row.screenNo,
      description: `试验参与者 ${row.screenNo}（${row.name}）的源文件目录，当前状态：${row.status}。`,
      children: subjectFolders.filter(folder => folder.subject === row.screenNo)
    }))
}

export const documentLibrary = reactive([
  {
    id: 'project-root',
    name: '项目文件夹',
    nodeType: 'folder',
    category: '项目文件夹',
    description: '按 GCP 规范维护各临床试验项目文档目录，可按项目自定义扩展。',
    children: [
      {
        id: 'project-kx301',
        name: 'CT-101 晚期实体瘤 I 期',
        nodeType: 'folder',
        category: '项目',
        projectNo: 'CTMS-2026-001',
        children: [
          {
            id: 'kx-protocol',
            name: '01 试验方案与研究资料',
            nodeType: 'folder',
            category: '项目目录',
            children: [
              {
                id: 'file-kx-protocol',
                applicationKey: 'protocol',
                name: '临床试验方案_KX301_V3.2.pdf',
                nodeType: 'file',
                ext: 'pdf',
                size: '4.8 MB',
                version: 'V3.2',
                versionDate: '2026-08-28',
                owner: '赵某',
                updatedAt: '2026-08-28 14:33',
                status: '已归档',
                archived: true,
                autoArchive: true,
                source: '项目资料同步',
                versions: [
                  { version: 'V3.2', date: '2026-08-28', owner: '赵某', remark: '伦理批准后正式生效', current: true },
                  { version: 'V3.1', date: '2026-07-16', owner: '赵某', remark: '修订剂量递增部分', current: false },
                  { version: 'V3.0', date: '2026-06-18', owner: '褚某', remark: '立项版本', current: false }
                ],
                history: [
                  { time: '2026-08-28 14:33', user: '系统', action: '项目资料完成后自动归档 V3.2' },
                  { time: '2026-08-28 14:30', user: '赵某', action: '上传新版本 V3.2' },
                  { time: '2026-07-16 11:20', user: '赵某', action: '上传版本 V3.1' }
                ]
              },
              {
                id: 'file-kx-ib',
                applicationKey: 'ib',
                name: '研究者手册_IB_V5.0.pdf',
                nodeType: 'file',
                ext: 'pdf',
                size: '8.2 MB',
                version: 'V5.0',
                versionDate: '2026-08-20',
                owner: '褚某',
                updatedAt: '2026-08-20 09:16',
                status: '已归档',
                archived: true,
                autoArchive: true,
                source: '申办方上传',
                versions: [{ version: 'V5.0', date: '2026-08-20', owner: '褚某', remark: '当前生效版本', current: true }],
                history: [{ time: '2026-08-20 09:16', user: '系统', action: '自动归档至项目文件夹' }]
              }
            ]
          },
          {
            id: 'kx-ethics',
            name: '02 伦理与监管',
            nodeType: 'folder',
            category: '项目目录',
            description: '伦理批件、递交资料、修正案与持续审查均属本项目文件，统一归集在此目录下。',
            children: [
              {
                id: 'kx-ethics-approval',
                name: '伦理批件',
                nodeType: 'folder',
                category: '伦理资料',
                children: [
                  {
                    id: 'file-kx-ethics-approval',
                    applicationKey: 'ethics',
                    name: '伦理批件_20260818.pdf',
                    nodeType: 'file',
                    ext: 'pdf',
                    size: '1.6 MB',
                    version: 'V1.0',
                    versionDate: '2026-08-18',
                    owner: '吴某',
                    updatedAt: '2026-08-18 16:12',
                    status: '已归档',
                    archived: true,
                    autoArchive: true,
                    source: '伦理系统同步',
                    versions: [{ version: 'V1.0', date: '2026-08-18', owner: '吴某', remark: '正式批件', current: true }],
                    history: [{ time: '2026-08-18 16:12', user: '系统', action: '伦理审批完成，自动同步归档' }]
                  }
                ]
              },
              {
                id: 'kx-ethics-submission',
                name: '伦理递交资料',
                nodeType: 'folder',
                category: '伦理资料',
                children: [
                  {
                    id: 'file-kx-ethics-submission',
                    name: '初始审查递交清单_KX301_20260805.pdf',
                    nodeType: 'file',
                    ext: 'pdf',
                    size: '620 KB',
                    version: 'V1.0',
                    versionDate: '2026-08-05',
                    owner: '吴某',
                    updatedAt: '2026-08-05 10:24',
                    status: '已归档',
                    archived: true,
                    autoArchive: true,
                    source: '伦理系统同步',
                    versions: [{ version: 'V1.0', date: '2026-08-05', owner: '吴某', remark: '初始审查递交材料清单', current: true }],
                    history: [{ time: '2026-08-05 10:24', user: '吴某', action: '上传并归档' }]
                  }
                ]
              },
              {
                id: 'kx-ethics-amendment',
                name: '修正案',
                nodeType: 'folder',
                category: '伦理资料',
                children: [
                  {
                    id: 'file-kx-ethics-amendment',
                    name: '方案修正案递交函_V3.2_20260822.pdf',
                    nodeType: 'file',
                    ext: 'pdf',
                    size: '410 KB',
                    version: 'V1.0',
                    versionDate: '2026-08-22',
                    owner: '赵某',
                    updatedAt: '2026-08-22 14:08',
                    status: '待确认',
                    archived: false,
                    autoArchive: false,
                    source: '研究者上传',
                    versions: [{ version: 'V1.0', date: '2026-08-22', owner: '赵某', remark: '方案 V3.2 对应修正案', current: true }],
                    history: [{ time: '2026-08-22 14:08', user: '赵某', action: '上传修正案递交函' }]
                  }
                ]
              },
              {
                id: 'kx-ethics-continuing',
                name: '持续/年度审查',
                nodeType: 'folder',
                category: '伦理资料',
                children: [
                  {
                    id: 'file-kx-ethics-continuing',
                    name: '年度跟踪审查报告_2026年度.docx',
                    nodeType: 'file',
                    ext: 'docx',
                    size: '380 KB',
                    version: 'V0.9',
                    versionDate: '2026-09-18',
                    owner: '钱某',
                    updatedAt: '2026-09-18 09:42',
                    status: '草稿',
                    archived: false,
                    autoArchive: false,
                    source: '研究者上传',
                    versions: [{ version: 'V0.9', date: '2026-09-18', owner: '钱某', remark: '待伦理委员会递交', current: true }],
                    history: [{ time: '2026-09-18 09:42', user: '钱某', action: '创建草稿' }]
                  }
                ]
              }
            ]
          },
          {
            id: 'kx-investigator',
            name: '03 研究者与中心文件',
            nodeType: 'folder',
            category: '项目目录',
            description: '中心级文件（分中心立项批件、机构委托函等）。研究者个人资质、授权分工与实验室/设备资质统一归集在「研究者文件夹（ISF）」子树，不在本目录重复存储。',
            children: [
              {
                id: 'file-kx-site-approval',
                name: '分中心立项批件_20260618.pdf',
                nodeType: 'file',
                ext: 'pdf',
                size: '980 KB',
                version: 'V1.0',
                versionDate: '2026-06-18',
                owner: '吴某',
                updatedAt: '2026-06-18 11:02',
                status: '已归档',
                archived: true,
                autoArchive: true,
                source: '机构系统同步',
                versions: [{ version: 'V1.0', date: '2026-06-18', owner: '吴某', remark: '分中心立项批件', current: true }],
                history: [{ time: '2026-06-18 11:02', user: '系统', action: '立项批准后自动归档' }]
              },
              {
                id: 'file-kx-org-letter',
                applicationKey: 'sponsor_qualification',
                name: '机构委托函_华创医药.pdf',
                nodeType: 'file',
                ext: 'pdf',
                size: '430 KB',
                version: 'V1.0',
                versionDate: '2026-06-20',
                owner: '吴某',
                updatedAt: '2026-06-20 09:35',
                status: '已归档',
                archived: true,
                autoArchive: true,
                source: '机构系统同步',
                versions: [{ version: 'V1.0', date: '2026-06-20', owner: '吴某', remark: '机构委托 CRO 的委托函', current: true }],
                history: [{ time: '2026-06-20 09:35', user: '吴某', action: '上传并归档' }]
              }
            ]
          },
          {
            id: 'kx-subject',
            name: '04 试验参与者相关',
            nodeType: 'folder',
            category: '项目目录',
            children: [
              {
                id: 'file-kx-icf',
                applicationKey: 'icf',
                name: '知情同意书_KX301_V3.2.docx',
                nodeType: 'file', ext: 'docx', size: '540 KB', version: 'V3.2', versionDate: '2026-08-28', owner: '赵某', updatedAt: '2026-08-28 15:02', status: '已归档', archived: true, autoArchive: true, source: '项目资料同步',
                versions: [
                  { version: 'V3.2', date: '2026-08-28', owner: '赵某', remark: '与方案 V3.2 同步更新', current: true },
                  { version: 'V3.1', date: '2026-07-16', owner: '赵某', remark: '补充风险告知', current: false }
                ],
                history: [{ time: '2026-08-28 15:02', user: '系统', action: '方案生效后自动归档 V3.2' }]
              },
              {
                id: 'file-kx-screen-log',
                name: '试验参与者筛选登记表_KX301.xlsx',
                nodeType: 'file', ext: 'xlsx', size: '320 KB', version: 'V1.4', versionDate: '2026-09-20', owner: '朱某', updatedAt: '2026-09-20 17:26', status: '生效', archived: false, autoArchive: false, source: 'CRC 上传',
                versions: [{ version: 'V1.4', date: '2026-09-20', owner: '朱某', remark: '补充 9 月筛选记录', current: true }],
                history: [{ time: '2026-09-20 17:26', user: '朱某', action: '上传 V1.4' }]
              },
              {
                id: 'file-kx-code-list',
                name: '试验参与者鉴认代码表_KX301.xlsx',
                nodeType: 'file', ext: 'xlsx', size: '260 KB', version: 'V2.0', versionDate: '2026-09-15', owner: '朱某', updatedAt: '2026-09-15 11:08', status: '生效', archived: false, autoArchive: false, source: 'CRC 上传',
                versions: [{ version: 'V2.0', date: '2026-09-15', owner: '朱某', remark: '新增 5 例试验参与者编码', current: true }],
                history: [{ time: '2026-09-15 11:08', user: '朱某', action: '上传 V2.0' }]
              }
            ]
          },
          {
            id: 'kx-drug',
            name: '05 药品与物资',
            nodeType: 'folder',
            category: '项目目录',
            children: [
              {
                id: 'file-kx-drug-receipt',
                name: '试验药品接收记录_KX301_20260620.pdf',
                nodeType: 'file', ext: 'pdf', size: '1.1 MB', version: 'V1.0', versionDate: '2026-06-20', owner: '卫某', updatedAt: '2026-06-20 14:40', status: '已归档', archived: true, autoArchive: true, source: '药品管理员上传',
                versions: [{ version: 'V1.0', date: '2026-06-20', owner: '卫某', remark: '首批药品接收', current: true }],
                history: [{ time: '2026-06-20 14:40', user: '卫某', action: '上传并归档' }]
              },
              {
                id: 'file-kx-drug-temp',
                name: '药品温湿度监控记录_202609.xlsx',
                nodeType: 'file', ext: 'xlsx', size: '180 KB', version: 'V1.0', versionDate: '2026-09-21', owner: '卫某', updatedAt: '2026-09-21 08:30', status: '生效', archived: false, autoArchive: false, source: '药品管理员上传',
                versions: [{ version: 'V1.0', date: '2026-09-21', owner: '卫某', remark: '9 月监控记录', current: true }],
                history: [{ time: '2026-09-21 08:30', user: '卫某', action: '上传 9 月记录' }]
              },
              {
                id: 'file-kx-drug-dispense',
                name: '药品发放回收记录_KX301.xlsx',
                nodeType: 'file', ext: 'xlsx', size: '240 KB', version: 'V3.1', versionDate: '2026-09-19', owner: '卫某', updatedAt: '2026-09-19 16:12', status: '生效', archived: false, autoArchive: false, source: '药品管理员上传',
                versions: [{ version: 'V3.1', date: '2026-09-19', owner: '卫某', remark: '更新至 9 月 19 日发放记录', current: true }],
                history: [{ time: '2026-09-19 16:12', user: '卫某', action: '上传 V3.1' }]
              }
            ]
          },
          {
            id: 'kx-monitor',
            name: '06 监查、稽查与质控',
            nodeType: 'folder',
            category: '项目目录',
            children: [
              {
                id: 'file-kx-monitor-report',
                name: '监查报告_KX301_第3次_20260910.pdf',
                nodeType: 'file', ext: 'pdf', size: '1.8 MB', version: 'V1.0', versionDate: '2026-09-10', owner: '魏某', updatedAt: '2026-09-10 18:05', status: '待确认', archived: false, autoArchive: false, source: 'CRA 上传',
                versions: [{ version: 'V1.0', date: '2026-09-10', owner: '魏某', remark: '第 3 次定期监查报告', current: true }],
                history: [{ time: '2026-09-10 18:05', user: '魏某', action: '上传监查报告，待 PI 确认' }]
              },
              {
                id: 'file-kx-qc-record',
                name: '质控检查记录_KX301_20260815.pdf',
                nodeType: 'file', ext: 'pdf', size: '980 KB', version: 'V1.0', versionDate: '2026-08-15', owner: '陶某', updatedAt: '2026-08-15 15:36', status: '已归档', archived: true, autoArchive: true, source: '质控管理员上传',
                versions: [{ version: 'V1.0', date: '2026-08-15', owner: '陶某', remark: '中心质控检查记录', current: true }],
                history: [{ time: '2026-08-15 15:36', user: '陶某', action: '质控完成后归档' }]
              }
            ]
          },
          {
            id: 'kx-safety',
            name: '07 安全事件',
            nodeType: 'folder',
            category: '项目目录',
            children: [
              {
                id: 'file-kx-sae-report',
                name: 'SAE报告_KX301_20260905.pdf',
                nodeType: 'file', ext: 'pdf', size: '760 KB', version: 'V1.0', versionDate: '2026-09-05', owner: '钱某', updatedAt: '2026-09-05 21:12', status: '已归档', archived: true, autoArchive: true, source: '安全事件模块同步',
                versions: [{ version: 'V1.0', date: '2026-09-05', owner: '钱某', remark: '首次报告', current: true }],
                history: [{ time: '2026-09-05 21:12', user: '系统', action: 'SAE 上报后自动归档' }]
              },
              {
                id: 'file-kx-sae-receipt',
                name: 'SAE上报递交回执_20260905.pdf',
                nodeType: 'file', ext: 'pdf', size: '220 KB', version: 'V1.0', versionDate: '2026-09-06', owner: '吴某', updatedAt: '2026-09-06 09:18', status: '生效', archived: false, autoArchive: false, source: '机构办上传',
                versions: [{ version: 'V1.0', date: '2026-09-06', owner: '吴某', remark: '伦理与机构办签收回执', current: true }],
                history: [{ time: '2026-09-06 09:18', user: '吴某', action: '上传签收回执' }]
              },
              {
                id: 'file-kx-susar-report',
                name: 'SUSAR报告_KX301_20260912.pdf',
                nodeType: 'file', ext: 'pdf', size: '690 KB', version: 'V1.0', versionDate: '2026-09-12', owner: '钱某', updatedAt: '2026-09-12 20:44', status: '待确认', archived: false, autoArchive: false, source: '安全事件模块同步',
                versions: [{ version: 'V1.0', date: '2026-09-12', owner: '钱某', remark: '可疑且非预期严重不良反应报告', current: true }],
                history: [{ time: '2026-09-12 20:44', user: '系统', action: '转 SUSAR 后生成报告' }]
              }
            ]
          },
          {
            id: 'kx-closeout',
            name: '08 关中心与结题归档',
            nodeType: 'folder',
            category: '项目目录',
            children: [
              {
                id: 'file-kx-closeout-checklist',
                name: '关中心检查清单_KX301_模板_V1.0.docx',
                nodeType: 'file', ext: 'docx', size: '300 KB', version: 'V1.0', versionDate: '2026-07-08', owner: '机构办', updatedAt: '2026-07-08 10:15', status: '生效', archived: false, autoArchive: false, source: '机构文件维护',
                versions: [{ version: 'V1.0', date: '2026-07-08', owner: '机构办', remark: '关中心 6 项门槛对应清单', current: true }],
                history: [{ time: '2026-07-08 10:15', user: '机构办', action: '上传模板' }]
              },
              {
                id: 'file-kx-final-report-draft',
                name: '结题报告_KX301_草稿.docx',
                nodeType: 'file', ext: 'docx', size: '1.4 MB', version: 'V0.6', versionDate: '2026-09-16', owner: '赵某', updatedAt: '2026-09-16 17:50', status: '草稿', archived: false, autoArchive: false, source: '申办方上传',
                versions: [{ version: 'V0.6', date: '2026-09-16', owner: '赵某', remark: '待补充统计分析结果', current: true }],
                history: [{ time: '2026-09-16 17:50', user: '赵某', action: '上传草稿 V0.6' }]
              }
            ]
          },
          {
            id: 'kx-isf',
            name: '研究者文件夹（ISF）',
            nodeType: 'folder',
            category: '文件体系',
            scope: 'isf',
            description: '中心研究者文件夹（ISF）：研究者资质、授权与分工、实验室与检查。与试验主文件（TMF）同源维护，远程监查按授权只读阅览。',
            children: [
              {
                id: 'kx-isf-qual',
                name: '01 研究者资质',
                nodeType: 'folder',
                category: 'ISF 目录',
                children: [
                  {
                    id: 'kx-isf-qual-pi',
                    name: 'PI 资质',
                    nodeType: 'folder',
                    category: 'ISF 目录',
                    children: [
                      {
                        id: 'isf-kx-pi-cv',
                        applicationKey: 'pi_cv',
                        name: 'PI_简历及GCP证书_钱某.pdf',
                        nodeType: 'file',
                        ext: 'pdf',
                        size: '860 KB',
                        version: 'V2.0',
                        versionDate: '2026-09-02',
                        owner: '赵某',
                        updatedAt: '2026-09-02 15:20',
                        status: '生效',
                        archived: false,
                        autoArchive: false,
                        source: 'CRC 上传',
                        versions: [
                          { version: 'V2.0', date: '2026-09-02', owner: '赵某', remark: '补充 GCP 证书（2026-2029）', current: true },
                          { version: 'V1.0', date: '2026-06-18', owner: '赵某', remark: '立项时归档', current: false }
                        ],
                        history: [
                          { time: '2026-09-02 15:20', user: '赵某', action: '上传新版本 V2.0' },
                          { time: '2026-06-18 09:32', user: '赵某', action: '上传 V1.0' }
                        ]
                      }
                    ]
                  },
                  {
                    id: 'kx-isf-qual-subi',
                    name: 'Sub-I 资质',
                    nodeType: 'folder',
                    category: 'ISF 目录',
                    children: [
                      {
                        id: 'isf-kx-subi',
                        name: 'Sub-I_资质文件汇总.pdf',
                        nodeType: 'file',
                        ext: 'pdf',
                        size: '1.2 MB',
                        version: 'V1.1',
                        versionDate: '2026-08-29',
                        owner: '赵某',
                        updatedAt: '2026-08-29 10:06',
                        status: '生效',
                        archived: false,
                        autoArchive: false,
                        source: 'CRC 上传',
                        versions: [
                          { version: 'V1.1', date: '2026-08-29', owner: '赵某', remark: '新增 1 名 Sub-I', current: true },
                          { version: 'V1.0', date: '2026-06-18', owner: '赵某', remark: '立项时归档', current: false }
                        ],
                        history: [{ time: '2026-08-29 10:06', user: '赵某', action: '上传新版本 V1.1' }]
                      }
                    ]
                  }
                ]
              },
              {
                id: 'kx-isf-auth',
                name: '02 授权与分工',
                nodeType: 'folder',
                category: 'ISF 目录',
                children: [
                  {
                    id: 'isf-kx-auth',
                    applicationKey: 'team',
                    name: '研究团队授权分工表_V2.1.pdf',
                    nodeType: 'file',
                    ext: 'pdf',
                    size: '620 KB',
                    version: 'V2.1',
                    versionDate: '2026-08-30',
                    owner: '孙某',
                    updatedAt: '2026-08-30 11:42',
                    status: '生效',
                    archived: false,
                    autoArchive: false,
                    source: 'CRA 上传',
                    versions: [
                      { version: 'V2.1', date: '2026-08-30', owner: '孙某', remark: '调整授权活动分工', current: true },
                      { version: 'V2.0', date: '2026-08-20', owner: '赵某', remark: '新增 CRC 授权', current: false }
                    ],
                    history: [{ time: '2026-08-30 11:42', user: '孙某', action: '上传新版本 V2.1' }]
                  }
                ]
              },
              {
                id: 'kx-isf-lab',
                name: '03 实验室与检查',
                nodeType: 'folder',
                category: 'ISF 目录',
                children: [
                  {
                    id: 'kx-isf-lab-qual',
                    name: '实验室资质',
                    nodeType: 'folder',
                    category: 'ISF 目录',
                    children: [
                      {
                        id: 'isf-kx-lab-cert',
                        applicationKey: 'lab_qualification',
                        name: '中心实验室资质认定证书_检验科_2026.pdf',
                        nodeType: 'file',
                        ext: 'pdf',
                        size: '740 KB',
                        version: 'V1.0',
                        versionDate: '2026-08-26',
                        owner: '赵某',
                        updatedAt: '2026-08-26 16:08',
                        status: '生效',
                        archived: false,
                        autoArchive: false,
                        source: 'CRC 上传',
                        versions: [{ version: 'V1.0', date: '2026-08-26', owner: '赵某', remark: '有效期至 2028-08-25', current: true }],
                        history: [{ time: '2026-08-26 16:08', user: '赵某', action: '上传 V1.0' }]
                      }
                    ]
                  },
                  {
                    id: 'kx-isf-lab-equip',
                    name: '仪器检定证书',
                    nodeType: 'folder',
                    category: 'ISF 目录',
                    description: '设备检定证书引用机构公共资料「机构公共资料 / 设备检定证书」，不在本项目重复存储。',
                    children: []
                  }
                ]
              }
            ]
          },
          {
            id: 'kx-subject-files',
            name: '试验参与者文件夹',
            nodeType: 'folder',
            category: '项目目录',
            // ⚠️ 必须显式标 scope：projectFilesOf 默认 scope='tmf'，
            //    而「无 scope 的节点」会被当成 TMF ⇒ 试验参与者源文件会污染 TMF 完整率。
            //    标成 'subject' 后，取 TMF / ISF 时都会跳过整棵子树。
            scope: 'subject',
            // ⚠️ 只读引用：试验参与者源文件的**唯一写入口在「试验参与者管理 → 试验参与者详情 → 试验参与者文件」**
            //    （上传即受控、不提供物理删除、只能作废）。这里若可写，等于绕过那套更严的规则。
            //    readOnly 会让整棵子树被 isInstitutionNode 判为只读区，与「机构公共资料」同一机制。
            readOnly: true,
            description: '一位试验参与者一个文件夹，用于归集各试验参与者的源文件（知情同意书、检验与检查报告、病程记录等）。试验参与者名单与目录内容与「试验参与者管理」同源，此处只读阅览。',
            children: buildSubjectFolderTree('CTMS-2026-001')
          }
        ]
      },
      {
        id: 'project-abx102',
        name: 'ABX-102 联合治疗随机双盲对照研究',
        nodeType: 'folder',
        category: '项目',
        projectNo: 'CTMS-2026-002',
        children: [
          {
            id: 'abx102-protocol',
            name: '01 试验方案与研究资料',
            nodeType: 'folder',
            category: '项目目录',
            children: [
              {
                id: 'file-abx102-protocol',
                name: '临床试验方案_ABX102_V1.0.pdf',
                nodeType: 'file', ext: 'pdf', size: '3.2 MB', version: 'V1.0', versionDate: '2026-08-27', owner: '秦某', updatedAt: '2026-08-27 09:40', status: '草稿', archived: false, autoArchive: false, source: '申办方上传',
                versions: [{ version: 'V1.0', date: '2026-08-27', owner: '秦某', remark: '立项送审版本', current: true }],
                history: [{ time: '2026-08-27 09:40', user: '秦某', action: '上传立项送审版本' }]
              }
            ]
          },
          { id: 'abx102-ethics', name: '02 伦理与监管', nodeType: 'folder', category: '项目目录', children: [] },
          { id: 'abx102-investigator', name: '03 研究者与中心文件', nodeType: 'folder', category: '项目目录', children: [] }
        ]
      },
      {
        id: 'project-anticoag',
        name: '新型抗凝药房颤研究',
        nodeType: 'folder',
        category: '项目',
        projectNo: 'CTMS-2026-003',
        children: [
          { id: 'anticoag-protocol', name: '01 试验方案与研究资料', nodeType: 'folder', category: '项目目录', children: [] },
          { id: 'anticoag-ethics', name: '02 伦理与监管', nodeType: 'folder', category: '项目目录', children: [] },
          { id: 'anticoag-investigator', name: '03 研究者与中心文件', nodeType: 'folder', category: '项目目录', children: [] },
          {
            id: 'anticoag-isf',
            name: '研究者文件夹（ISF）',
            nodeType: 'folder',
            category: '文件体系',
            scope: 'isf',
            description: '中心研究者文件夹（ISF）：研究者资质、授权与分工、实验室与检查。与试验主文件（TMF）同源维护，远程监查按授权只读阅览。',
            children: [
              { id: 'anticoag-isf-qual', name: '01 研究者资质', nodeType: 'folder', category: 'ISF 目录', children: [] },
              {
                id: 'anticoag-isf-auth',
                name: '02 授权与分工',
                nodeType: 'folder',
                category: 'ISF 目录',
                children: [
                  {
                    id: 'isf-anticoag-auth',
                    name: '研究团队授权分工表_V1.1.pdf',
                    nodeType: 'file', ext: 'pdf', size: '540 KB', version: 'V1.1', versionDate: '2026-05-06', owner: '示例受试者020', updatedAt: '2026-05-06 10:18', status: '生效', archived: false, autoArchive: false, source: 'CRC 上传',
                    versions: [{ version: 'V1.1', date: '2026-05-06', owner: '示例受试者020', remark: '启动后首次更新', current: true }],
                    history: [{ time: '2026-05-06 10:18', user: '示例受试者020', action: '上传 V1.1' }]
                  }
                ]
              },
              { id: 'anticoag-isf-lab', name: '03 实验室与检查', nodeType: 'folder', category: 'ISF 目录', children: [] }
            ]
          }
        ]
      },
      {
        id: 'project-rc88',
        name: 'CT-201 淋巴瘤多中心研究',
        nodeType: 'folder',
        category: '项目',
        projectNo: 'CTMS-2026-004',
        children: [
          { id: 'rc88-protocol', name: '01 试验方案与研究资料', nodeType: 'folder', category: '项目目录', children: [] },
          { id: 'rc88-ethics', name: '02 伦理与监管', nodeType: 'folder', category: '项目目录', children: [] },
          {
            id: 'rc88-isf',
            name: '研究者文件夹（ISF）',
            nodeType: 'folder',
            category: '文件体系',
            scope: 'isf',
            description: '中心研究者文件夹（ISF）：研究者资质、授权与分工、实验室与检查。与试验主文件（TMF）同源维护，远程监查按授权只读阅览。',
            children: [
              {
                id: 'rc88-isf-qual',
                name: '01 研究者资质',
                nodeType: 'folder',
                category: 'ISF 目录',
                children: [
                  {
                    id: 'isf-rc88-pi-cv',
                    name: 'PI_简历及GCP证书_韩某.pdf',
                    nodeType: 'file', ext: 'pdf', size: '790 KB', version: 'V2.0', versionDate: '2026-03-11', owner: '杨某', updatedAt: '2026-03-11 09:44', status: '生效', archived: false, autoArchive: false, source: 'CRC 上传',
                    versions: [{ version: 'V2.0', date: '2026-03-11', owner: '杨某', remark: '更新 GCP 证书有效期', current: true }],
                    history: [{ time: '2026-03-11 09:44', user: '杨某', action: '上传 V2.0' }]
                  }
                ]
              },
              {
                id: 'rc88-isf-auth',
                name: '02 授权与分工',
                nodeType: 'folder',
                category: 'ISF 目录',
                children: [
                  {
                    id: 'isf-rc88-auth',
                    name: '研究团队授权分工表_V3.0.pdf',
                    nodeType: 'file', ext: 'pdf', size: '580 KB', version: 'V3.0', versionDate: '2026-08-14', owner: '杨某', updatedAt: '2026-08-14 15:02', status: '生效', archived: false, autoArchive: false, source: 'CRC 上传',
                    versions: [{ version: 'V3.0', date: '2026-08-14', owner: '杨某', remark: '关中心前最终版授权分工', current: true }],
                    history: [{ time: '2026-08-14 15:02', user: '杨某', action: '上传 V3.0' }]
                  }
                ]
              },
              { id: 'rc88-isf-lab', name: '03 实验室与检查', nodeType: 'folder', category: 'ISF 目录', children: [] }
            ]
          }
        ]
      },
      {
        id: 'project-v21',
        name: '疫苗 A免疫原性与安全性试验',
        nodeType: 'folder',
        category: '项目',
        projectNo: 'CTMS-2026-005',
        children: [
          {
            id: 'v21-protocol',
            name: '01 试验方案与研究资料',
            nodeType: 'folder',
            category: '项目目录',
            children: [
              {
                id: 'file-v21-protocol',
                name: '临床试验方案_V21_V2.1.pdf',
                nodeType: 'file', ext: 'pdf', size: '3.6 MB', version: 'V2.1', versionDate: '2026-08-12', owner: '李某', updatedAt: '2026-08-12 10:30', status: '已归档', archived: true, autoArchive: true, source: '研究者上传',
                versions: [
                  { version: 'V2.1', date: '2026-08-12', owner: '李某', remark: '按伦理意见修订免疫原性次要终点', current: true },
                  { version: 'V2.0', date: '2026-05-20', owner: '李某', remark: '历史版本', current: false }
                ],
                history: [{ time: '2026-08-12 10:30', user: '李某', action: '上传 V2.1 并归档历史版本' }]
              },
              {
                id: 'file-v21-ib',
                name: '研究者手册_V21_IB_V3.0.pdf',
                nodeType: 'file', ext: 'pdf', size: '6.2 MB', version: 'V3.0', versionDate: '2026-06-05', owner: '新**生物制品有限公司', updatedAt: '2026-06-05 16:12', status: '已归档', archived: true, autoArchive: true, source: '申办方上传',
                versions: [{ version: 'V3.0', date: '2026-06-05', owner: '新**生物制品有限公司', remark: '含最新免疫原性数据', current: true }], history: []
              }
            ]
          },
          {
            id: 'v21-ethics',
            name: '02 伦理与监管',
            nodeType: 'folder',
            category: '项目目录',
            children: [
              {
                id: 'file-v21-ethics-approval',
                name: '伦理审查批件_V21_2026.pdf',
                nodeType: 'file', ext: 'pdf', size: '1.1 MB', version: 'V1.0', versionDate: '2026-06-28', owner: '伦理委员会', updatedAt: '2026-06-28 15:40', status: '已归档', archived: true, autoArchive: true, source: '伦理委员会上传',
                versions: [{ version: 'V1.0', date: '2026-06-28', owner: '伦理委员会', remark: '批件有效期至 2027-06-27', current: true }], history: []
              },
              {
                id: 'file-v21-batch-release',
                applicationKey: 'drug_test',
                name: '疫苗批签发证明_V21_202606.pdf',
                nodeType: 'file', ext: 'pdf', size: '880 KB', version: 'V1.0', versionDate: '2026-06-08', owner: '新**生物制品有限公司', updatedAt: '2026-06-08 11:05', status: '已归档', archived: true, autoArchive: true, source: '申办方上传',
                versions: [{ version: 'V1.0', date: '2026-06-08', owner: '新**生物制品有限公司', remark: '对应批号 V21260601', current: true }], history: []
              }
            ]
          },
          {
            id: 'v21-icf',
            name: '03 试验参与者资料',
            nodeType: 'folder',
            category: '项目目录',
            children: [
              {
                id: 'file-v21-icf',
                name: '知情同意书_V21_V2.0.docx',
                nodeType: 'file', ext: 'docx', size: '540 KB', version: 'V2.0', versionDate: '2026-08-12', owner: '李某', updatedAt: '2026-08-12 10:35', status: '已归档', archived: true, autoArchive: true, source: '研究者上传',
                versions: [{ version: 'V2.0', date: '2026-08-12', owner: '李某', remark: '与方案 V2.1 同步更新', current: true }], history: []
              }
            ]
          },
          {
            id: 'v21-isf',
            name: '研究者文件夹（ISF）',
            nodeType: 'folder',
            category: '文件体系',
            scope: 'isf',
            description: '中心研究者文件夹（ISF）：研究者资质、授权与分工、实验室与检查。与试验主文件（TMF）同源维护，远程监查按授权只读阅览。',
            children: [
              { id: 'v21-isf-qual', name: '01 研究者资质', nodeType: 'folder', category: 'ISF 目录', children: [] },
              {
                id: 'v21-isf-auth',
                name: '02 授权与分工',
                nodeType: 'folder',
                category: 'ISF 目录',
                children: [
                  {
                    id: 'isf-v21-auth',
                    name: '研究团队授权分工表_V1.2.pdf',
                    nodeType: 'file', ext: 'pdf', size: '510 KB', version: 'V1.2', versionDate: '2026-03-18', owner: '李某', updatedAt: '2026-03-18 14:26', status: '生效', archived: false, autoArchive: false, source: 'CRC 上传',
                    versions: [{ version: 'V1.2', date: '2026-03-18', owner: '李某', remark: '新增疫苗管理授权', current: true }],
                    history: [{ time: '2026-03-18 14:26', user: '李某', action: '上传 V1.2' }]
                  }
                ]
              },
              { id: 'v21-isf-lab', name: '03 实验室与检查', nodeType: 'folder', category: 'ISF 目录', children: [] }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'institution-root',
    name: '机构公共资料',
    nodeType: 'folder',
    category: '机构级 · 只读',
    scope: 'institution',
    readOnly: true,
    description: '机构级公共资料（SOP、设备检定证书、实验室正常值范围、人员资质），不属任何单个项目，在项目工作区内仅供只读引用。',
    children: [
      {
        id: 'institution-sop',
        name: 'SOP',
        nodeType: 'folder',
        category: '机构目录',
        children: [
          {
            id: 'file-sop-project',
            name: 'SOP-CTMS-001_临床试验项目立项管理.pdf',
            nodeType: 'file', ext: 'pdf', size: '2.1 MB', version: 'V4.0', versionDate: '2026-07-01', owner: '机构办', updatedAt: '2026-07-01 09:00', status: '已归档', archived: true, autoArchive: true, source: '机构文件维护',
            versions: [
              { version: 'V4.0', date: '2026-07-01', owner: '机构办', remark: '2026 年修订版', current: true },
              { version: 'V3.2', date: '2025-05-09', owner: '机构办', remark: '历史版本', current: false }
            ],
            history: [{ time: '2026-07-01 09:00', user: '机构办', action: '发布 V4.0 并归档历史版本' }]
          },
          {
            id: 'file-sop-sae',
            name: 'SOP-SAE-003_严重不良事件上报.pdf',
            nodeType: 'file', ext: 'pdf', size: '1.4 MB', version: 'V3.1', versionDate: '2026-06-15', owner: '机构办', updatedAt: '2026-06-15 14:22', status: '已归档', archived: true, autoArchive: true, source: '机构文件维护',
            versions: [{ version: 'V3.1', date: '2026-06-15', owner: '机构办', remark: '当前生效版本', current: true }], history: []
          }
        ]
      },
      {
        id: 'institution-equipment',
        name: '设备检定证书',
        nodeType: 'folder',
        category: '机构目录',
        children: [
          {
            id: 'file-equipment-ecg',
            name: '心电图机检定证书_2026.pdf', nodeType: 'file', ext: 'pdf', size: '760 KB', version: 'V1.0', versionDate: '2026-01-15', owner: '设备科', updatedAt: '2026-01-15 08:46', status: '已归档', archived: true, autoArchive: true, source: '设备科上传',
            versions: [{ version: 'V1.0', date: '2026-01-15', owner: '设备科', remark: '有效期至 2027-01-14', current: true }], history: []
          }
        ]
      },
      {
        id: 'institution-lab-range',
        name: '正常值范围',
        nodeType: 'folder',
        category: '机构目录',
        children: [
          {
            id: 'file-lab-range',
            name: '实验室正常值范围_2026.xlsx', nodeType: 'file', ext: 'xlsx', size: '420 KB', version: 'V2.0', versionDate: '2026-08-30', owner: '检验科', updatedAt: '2026-08-30 09:20', status: '已归档', archived: true, autoArchive: true, source: '检验科上传',
            versions: [{ version: 'V2.0', date: '2026-08-30', owner: '检验科', remark: '更新生化参考范围', current: true }], history: []
          }
        ]
      },
      { id: 'institution-staff', name: '人员资质', nodeType: 'folder', category: '机构目录', children: [] }
    ]
  }
])
