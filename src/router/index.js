import { createRouter, createWebHashHistory } from 'vue-router'
import MainLayout from '../components/MainLayout.vue'
import SystemHomeView from '../views/SystemHomeView.vue'
import ProjectManagementView from '../views/ProjectManagementView.vue'
import RecruitmentManagementView from '../views/RecruitmentManagementView.vue'
import StartupManagementView from '../views/StartupManagementView.vue'
import MeetingManagementView from '../views/MeetingManagementView.vue'
import SubjectManagementView from '../views/SubjectManagementView.vue'
import VisitManagementView from '../views/VisitManagementView.vue'
import FollowUpManagementView from '../views/FollowUpManagementView.vue'
import DrugManagementView from '../views/DrugManagementView.vue'
import SampleManagementView from '../views/SampleManagementView.vue'
import FinanceManagementView from '../views/FinanceManagementView.vue'
import QualityManagementView from '../views/QualityManagementView.vue'
import SafetyManagementView from '../views/SafetyManagementView.vue'
import DocumentManagementView from '../views/DocumentManagementView.vue'
import PlatformManagementView from '../views/PlatformManagementView.vue'
import DrugBatchDispatchView from '../views/DrugBatchDispatchView.vue'
import FinanceOverviewView from '../views/FinanceOverviewView.vue'
import { installPermissionGuard } from './permissionGuard.js'
import DrugDictionaryView from '../views/DrugDictionaryView.vue'
import RemoteMonitoringView from '../views/RemoteMonitoringView.vue'
import ClosingStudyView from '../views/ClosingStudyView.vue'
import WorkbenchView from '../views/WorkbenchView.vue'
import LoginView from '../views/LoginView.vue'
import ActivateView from '../views/ActivateView.vue'
import PersonalTasksView from '../views/PersonalTasksView.vue'
import UnifiedAuditView from '../views/UnifiedAuditView.vue'
import InstitutionTemplatesView from '../views/InstitutionTemplatesView.vue'
import ArchiveCompletenessView from '../views/ArchiveCompletenessView.vue'
import InstitutionOverviewView from '../views/InstitutionOverviewView.vue'
import AccessScopeDemoView from '../views/AccessScopeDemoView.vue'

const routes = [
  /**
   * 登录页与账号激活页：独立于 MainLayout（不显示顶部导航与侧栏）
   *
   * 根路径 `/` 落到登录页；但**不做强制登录门禁** —— 直接深链
   * `/#/workspace/1/quality` 仍可进入，方便演示与自动化验证。
   *
   * 账号激活页对应「账号激活邮件」里的链接，形如 `/#/activate?email=xxx`。
   */
  { path: '/login', component: LoginView },
  { path: '/activate', component: ActivateView },
  {
    path: '/',
    component: MainLayout,
    redirect: '/login',
    children: [
      { path: 'system-home', component: SystemHomeView },
      { path: 'my', component: PersonalTasksView },
      { path: 'audit', component: UnifiedAuditView },
      { path: 'institution-templates', component: InstitutionTemplatesView },
      { path: 'archive-completeness', component: ArchiveCompletenessView },
      { path: 'org-overview', component: InstitutionOverviewView },
      { path: 'access-scope-demo', component: AccessScopeDemoView },
      { path: 'project', component: ProjectManagementView },
      { path: 'platform', component: PlatformManagementView },
      { path: 'platform/drug-dictionary', component: DrugDictionaryView },

      /**
       * 智能患者招募 —— **项目外顶级路由**（2026-10-21 从工作区移出）
       *
       * 招募是跨项目能力，挂在 `/workspace/:projectId/recruitment` 下会让同一批候选
       * 在别的项目里凭空消失。旧的深链保留一条重定向，避免历史链接 / 收藏直接 404。
       */
      { path: 'recruitment', component: RecruitmentManagementView },
      // 全院药品批量发放（项目外顶级路由）：跨项目药品总览与多项目批量发药
      { path: 'drug-batch', component: DrugBatchDispatchView },
      // 全院财务总览（项目外顶级路由）：跨项目经费总貌，含所属项目维度
      { path: 'finance-overview', component: FinanceOverviewView },

      // 进入项目后默认落在「工作台」（按角色聚合待办与关键指标）
      { path: 'workspace/:projectId', redirect: (to) => ({ path: `/workspace/${to.params.projectId}/workbench`, query: to.query }) },
      { path: 'workspace/:projectId/workbench', component: WorkbenchView },
      { path: 'workspace/:projectId/startup', component: StartupManagementView },
      { path: 'workspace/:projectId/meeting', component: MeetingManagementView },
      { path: 'workspace/:projectId/subject', component: SubjectManagementView },
      { path: 'workspace/:projectId/visit', component: VisitManagementView },
      { path: 'workspace/:projectId/followup', component: FollowUpManagementView },
      { path: 'workspace/:projectId/drug', component: DrugManagementView },
      { path: 'workspace/:projectId/sample', component: SampleManagementView },
      { path: 'workspace/:projectId/finance', component: FinanceManagementView },
      { path: 'workspace/:projectId/quality', component: QualityManagementView },
      { path: 'workspace/:projectId/remote', component: RemoteMonitoringView },
      { path: 'workspace/:projectId/safety', component: SafetyManagementView },
      { path: 'workspace/:projectId/document', component: DocumentManagementView },
      { path: 'workspace/:projectId/closing', component: ClosingStudyView },

      /**
       * 项目内招募（2026-10-26 恢复）
       *
       * 与项目外 `/recruitment` 是**两套**，定位不同：
       *   · 项目内：项目上下文来自路由，筛出来的候选直接归本项目，方案/纳排标准也取本项目的；
       *   · 项目外：不依赖项目（方案需手动维护/外部导入），审核通过时才选落哪个项目。
       * `scoped` 让同一个视图走两套项目上下文 ✓
       */
      { path: 'workspace/:projectId/recruitment', component: RecruitmentManagementView, props: { scoped: true } },

      // 旧的裸 segment 一律回项目列表（recruitment 已有顶级路由，见上）
      { path: 'startup', redirect: '/project' },
      { path: 'meeting', redirect: '/project' },
      { path: 'subject', redirect: '/project' },
      { path: 'visit', redirect: '/project' },
      { path: 'drug', redirect: '/project' },
      { path: 'finance', redirect: '/project' },
      { path: 'quality', redirect: '/project' },
      { path: 'remote', redirect: '/project' },
      { path: 'safety', redirect: '/project' },
      { path: 'document', redirect: '/project' },
      { path: 'closing', redirect: '/project' }
    ]
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

// 工作区模块的路由级权限守卫（导航里看不到的，直接输 URL 也进不去）
installPermissionGuard(router)

export default router
