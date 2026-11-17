// 临床试验临床研究中心（临床站点）管理数据

export const centerTypes = ['三级医院', '二级医院', '专科医院', '社区医院', '其他']

export const centerRows = [
  {
    id: 'CTR-001',
    centerCode: ' Site-001',
    centerName: '医药**附属医院',
    type: '三级医院',
    province: '江苏省',
    city: '南京市',
    contact: '钱主任',
    phone: '025-8888****',
    pi: '钱某',
    status: '启用',
    projects: ['CTMS-2026-001', 'CTMS-2026-002']
  },
  {
    id: 'CTR-002',
    centerCode: 'Site-002',
    centerName: '华**临床中心',
    type: '三级医院',
    province: '浙江省',
    city: '杭州市',
    contact: '孙院长',
    phone: '0571-8777****',
    pi: '蒋某',
    status: '启用',
    projects: ['CTMS-2026-001', 'CTMS-2026-003']
  },
  {
    id: 'CTR-003',
    centerCode: 'Site-003',
    centerName: '沪**临床中心',
    type: '三级医院',
    province: '上海市',
    city: '上海市',
    contact: '吴主任',
    phone: '021-6666****',
    pi: '喻某',
    status: '启用',
    projects: ['CTMS-2026-001']
  },
  {
    id: 'CTR-004',
    centerCode: 'Site-004',
    centerName: '京**临床中心',
    type: '三级医院',
    province: '北京市',
    city: '北京市',
    contact: '卫主任',
    phone: '010-6555****',
    pi: '秦某',
    status: '启用',
    projects: ['CTMS-2026-002', 'CTMS-2026-004']
  },
  {
    id: 'CTR-005',
    centerCode: 'Site-005',
    centerName: '南**临床中心',
    type: '三级医院',
    province: '广东省',
    city: '广州市',
    contact: '郑主任',
    phone: '020-8765****',
    pi: '李某',
    status: '启用',
    projects: ['CTMS-2026-003', 'CTMS-2026-005']
  },
  {
    id: 'CTR-006',
    centerCode: 'Site-006',
    centerName: '锦**临床中心',
    type: '三级医院',
    province: '四川省',
    city: '成都市',
    contact: '蒋主任',
    phone: '028-8555****',
    pi: '韩某',
    status: '停用',
    projects: ['CTMS-2026-004']
  }
]

// 按项目编号返回可用中心列表
/**
 * 🔴 **多中心设计已移除**（jack 2026-10-21）
 *
 * 本系统按**单中心（本院）**设计 ⇒ 一个项目只有一个中心 = 本院 ✓
 * · `centerRows` 保留（历史数据里还有 centerId / centerName 引用 ✗ 删了会显示空白 ✗）
 * · 但对外一律只给「本院」一条 ✓ —— 11 个调用点（结题 / 用户设置 / 启动准备 /
 *   研究团队 / 试验参与者表单 / 工作台…）不用改，也不会崩 ✓
 * · `getCenterById` 对任何历史 centerId 都返回本院 ✓（多中心数据统一归到本院 ✓）
 */
export const HOME_CENTER = centerRows[0]

/** 某项目可用的中心：单中心 ⇒ 永远只有本院一条 ✓ */
export function getCentersByProject() {
  return [HOME_CENTER]
}

/** 按 id 取中心：单中心 ⇒ 一律归到本院 ✓（历史 centerId 不会取不到 ✓） */
export function getCenterById() {
  return HOME_CENTER
}
