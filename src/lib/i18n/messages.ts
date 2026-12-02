import type { ProjectStatus, TaskPriority, TaskStatus } from "@/types/database";

/**
 * ClientFlow 轻量级中英双语字典（默认英文 `en`，支持网页端一键切换至简体中文 `zh`）。
 *
 * 设计原则：
 *  - 英文文案保持与现有 V1.5 完整一致，确保所有单元测试与 Playwright E2E 零破坏；
 *  - 不改动 URL 路由结构，避免影响已部署链接与书签；
 *  - 全类型安全，缺失字段在编译期即可发现。
 */

export type Locale = "en" | "zh";

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_STORAGE_KEY = "clientflow:locale";

export type AppMessages = {
  common: {
    signIn: string;
    createAccount: string;
    tryLiveDemo: string;
    switchLanguageLabel: string;
    switchButtonText: string;
  };
  nav: {
    workspaceGroup: string;
    organizationGroup: string;
    dashboard: string;
    aiIntake: string;
    clients: string;
    projects: string;
    tasks: string;
    team: string;
    billing: string;
    settings: string;
  };
  projectStatus: Record<ProjectStatus, string>;
  taskStatus: Record<TaskStatus, string>;
  taskPriority: Record<TaskPriority, string>;
  home: {
    eyebrow: string;
    subtitle: string;
    cardTitle: string;
    cardDescription: string;
    highlights: readonly string[];
  };
  demo: {
    bannerTitle: string;
    bannerBody: string;
    resetSampleData: string;
    dashboardTitle: string;
    dashboardSubtitle: string;
    tryAiBriefIntake: string;
    intakeAddedTitle: string;
    completedRevenue: string;
    pipelinePrefix: string;
    totalClients: string;
    sampleAgencyRoster: string;
    activeProjects: string;
    activeProjectsHint: string;
    openTasks: string;
    openTasksHint: string;
    recentProjects: string;
    recentProjectsDesc: string;
    noTasks: string;
    doneSuffix: string;
    upcomingDeadlines: string;
    upcomingDeadlinesDesc: string;
    kindProject: string;
    kindTask: string;
    overduePrefix: string;
    duePrefix: string;
    clientsTitle: string;
    clientsSubtitle: string;
    projectsTitle: string;
    projectsSubtitle: string;
    tasksTitle: string;
    tasksSubtitle: string;
    markDone: string;
    reopen: string;
    percentDoneSuffix: string;
  };
  ai: {
    badgeIntake: string;
    badgeTrust: string;
    pageTitle: string;
    pageSubtitle: string;
    errorTitle: string;
    step1Title: string;
    step1Desc: string;
    briefLabel: string;
    briefPlaceholder: string;
    byokTitleOptional: string;
    byokActivePrefix: string;
    byokSandboxHint: string;
    clearKey: string;
    configureKey: string;
    hideKeySettings: string;
    providerPreset: string;
    yourApiKey: string;
    baseUrlLabel: string;
    modelLabel: string;
    securityNotice: string;
    noWriteHint: string;
    analyzingBtn: string;
    generateBtn: string;
    generateByokBtn: string;
    step2Title: string;
    badgeLiveByok: string;
    badgeLive: string;
    badgeSandbox: string;
    tokensSuffix: string;
    assumptionsTitle: string;
    noAssumptions: string;
    risksTitle: string;
    noRisks: string;
    clientProfileTitle: string;
    clientProfileDescWorkspace: string;
    clientProfileDescDemo: string;
    clientTargetLabel: string;
    createNewClientOption: string;
    existingClientLinkedNotice: string;
    clientName: string;
    company: string;
    email: string;
    phone: string;
    projectScopeTitle: string;
    projectScopeDesc: string;
    projectName: string;
    estimatedValue: string;
    initialStatus: string;
    startDate: string;
    dueDate: string;
    deliverableTasksTitle: string;
    deliverableTasksDesc: string;
    addTask: string;
    taskPrefix: string;
    taskTitlePlaceholder: string;
    priorityLabel: string;
    discardDraft: string;
    creatingBtn: string;
    approveDemoBtn: string;
    approveWorkspaceBtn: string;
  };
};

export const MESSAGES: Record<Locale, AppMessages> = {
  en: {
    common: {
      signIn: "Sign in",
      createAccount: "Create account",
      tryLiveDemo: "Try live demo",
      switchLanguageLabel: "Switch language to Simplified Chinese",
      switchButtonText: "中文",
    },
    nav: {
      workspaceGroup: "Workspace",
      organizationGroup: "Organization",
      dashboard: "Dashboard",
      aiIntake: "AI Intake",
      clients: "Clients",
      projects: "Projects",
      tasks: "Tasks",
      team: "Team & Roles",
      billing: "Billing & Plans",
      settings: "Settings",
    },
    projectStatus: {
      planning: "Planning",
      in_progress: "In progress",
      on_hold: "On hold",
      completed: "Completed",
      cancelled: "Cancelled",
    },
    taskStatus: {
      todo: "To do",
      in_progress: "In progress",
      done: "Done",
    },
    taskPriority: {
      low: "Low",
      medium: "Medium",
      high: "High",
    },
    home: {
      eyebrow: "ClientFlow V1.5 · AI-Assisted CRM",
      subtitle:
        "A lightweight CRM and project management platform for freelancers and small agencies: turn raw client briefs into structured projects, tasks, and live revenue analytics.",
      cardTitle: "Everything you need from client to dashboard",
      cardDescription:
        "User → Client → Project → Task → Dashboard, isolated per account in PostgreSQL.",
      highlights: [
        "AI Brief-to-Project Intake: convert unstructured client emails into clients, projects, tasks & scope risks",
        "Client directory with contact details, notes and linked project history",
        "Project management with status tracking, budgets, timelines and foreign-key safety",
        "Task management with priorities, quick status toggles and automatic project progress",
        "Dashboard analytics for completed revenue, pipeline value and upcoming deadlines",
        "Row Level Security with owner-only policies on every table and server-verified sessions",
      ],
    },
    demo: {
      bannerTitle: "Interactive demo mode",
      bannerBody:
        "explore sample data & AI project intake safely in your browser. Changes reset on reload.",
      resetSampleData: "Reset sample data",
      dashboardTitle: "Dashboard",
      dashboardSubtitle:
        "Live revenue metrics, project progress and upcoming deadlines from sample data.",
      tryAiBriefIntake: "Try AI Brief Intake",
      intakeAddedTitle: "AI intake added to demo workspace",
      completedRevenue: "Completed revenue",
      pipelinePrefix: "Pipeline:",
      totalClients: "Total clients",
      sampleAgencyRoster: "Sample agency roster",
      activeProjects: "Active projects",
      activeProjectsHint: "Planning, in progress & on hold",
      openTasks: "Open tasks",
      openTasksHint: "Toggle tasks in the Tasks tab to watch this update",
      recentProjects: "Recent projects",
      recentProjectsDesc: "Progress updates automatically from task status.",
      noTasks: "No tasks",
      doneSuffix: "done",
      upcomingDeadlines: "Upcoming deadlines",
      upcomingDeadlinesDesc: "Open projects and tasks ordered by due date.",
      kindProject: "Project",
      kindTask: "Task",
      overduePrefix: "Overdue ·",
      duePrefix: "Due",
      clientsTitle: "Clients",
      clientsSubtitle: "Sample client directory.",
      projectsTitle: "Projects",
      projectsSubtitle: "Sample projects with live progress calculated from demo tasks.",
      tasksTitle: "Tasks",
      tasksSubtitle:
        'Click "Mark done" or "Reopen" to see live progress and dashboard counts recalculate.',
      markDone: "Mark done",
      reopen: "Reopen",
      percentDoneSuffix: "done",
    },
    ai: {
      badgeIntake: "AI Brief-to-Project Intake",
      badgeTrust: "Zod-validated · Human-in-the-loop · BYOK ready",
      pageTitle: "AI Project Intake",
      pageSubtitle:
        "Paste any unstructured client email, inquiry, or meeting note. ClientFlow extracts a structured client record, project estimate, prioritized tasks, and scope risks for your review before saving.",
      errorTitle: "Unable to complete intake",
      step1Title: "1. Paste Client Brief",
      step1Desc: "Choose a sample inquiry or paste your own text (English or Chinese).",
      briefLabel: "Client brief / email / meeting notes",
      briefPlaceholder: "Paste a client email, RFP summary, or discovery call notes...",
      byokTitleOptional: "Use your own API key (BYOK · Optional)",
      byokActivePrefix: "BYOK active",
      byokSandboxHint: "Leave empty to run the free Sandbox Parser",
      clearKey: "Clear key",
      configureKey: "Configure API key",
      hideKeySettings: "Hide key settings",
      providerPreset: "Provider preset",
      yourApiKey: "Your API key",
      baseUrlLabel: "API Base URL (HTTPS)",
      modelLabel: "Model",
      securityNotice:
        "Your key stays strictly in this browser tab's memory (never saved to localStorage, cookies, or database) and is forwarded over HTTPS solely for this request without server logging. Refreshing the page clears it immediately.",
      noWriteHint:
        "Nothing is written to your workspace until you review and approve the proposal below.",
      analyzingBtn: "Analyzing brief...",
      generateBtn: "Generate Structured Plan",
      generateByokBtn: "Generate with Your API Key",
      step2Title: "2. Review & Edit Structured Proposal",
      badgeLiveByok: "Live LLM (BYOK)",
      badgeLive: "Live LLM",
      badgeSandbox: "Sandbox Parser",
      tokensSuffix: "tokens",
      assumptionsTitle: "Scope Assumptions",
      noAssumptions: "No extra assumptions flagged.",
      risksTitle: "Commercial & Delivery Risks",
      noRisks: "No major commercial risks detected.",
      clientProfileTitle: "Client Profile",
      clientProfileDescWorkspace: "Attach to an existing client or create a new client record.",
      clientProfileDescDemo: "Verify extracted client contact fields before saving.",
      clientTargetLabel: "Client target",
      createNewClientOption: "Create new client from proposal",
      existingClientLinkedNotice:
        "The new project and tasks will be linked to the selected existing client.",
      clientName: "Client name",
      company: "Company",
      email: "Email",
      phone: "Phone",
      projectScopeTitle: "Project Scope & Estimate",
      projectScopeDesc: "Adjust budget, status, or delivery dates as needed.",
      projectName: "Project name",
      estimatedValue: "Estimated value (USD)",
      initialStatus: "Initial status",
      startDate: "Start date",
      dueDate: "Due date",
      deliverableTasksTitle: "Deliverable Tasks",
      deliverableTasksDesc: "Edit, prioritize, add, or remove tasks before approving creation.",
      addTask: "Add task",
      taskPrefix: "Task",
      taskTitlePlaceholder: "Deliverable title",
      priorityLabel: "Priority",
      discardDraft: "Discard draft",
      creatingBtn: "Creating records...",
      approveDemoBtn: "Approve & Add to Demo Workspace",
      approveWorkspaceBtn: "Approve & Create in Workspace",
    },
  },
  zh: {
    common: {
      signIn: "登录",
      createAccount: "注册账号",
      tryLiveDemo: "在线体验 Demo",
      switchLanguageLabel: "Switch language to English",
      switchButtonText: "EN",
    },
    nav: {
      workspaceGroup: "工作空间",
      organizationGroup: "组织与计费",
      dashboard: "仪表盘",
      aiIntake: "AI 需求立项",
      clients: "客户",
      projects: "项目",
      tasks: "任务",
      team: "团队与权限",
      billing: "订阅与账单",
      settings: "设置",
    },
    projectStatus: {
      planning: "规划中",
      in_progress: "进行中",
      on_hold: "已暂停",
      completed: "已完成",
      cancelled: "已取消",
    },
    taskStatus: {
      todo: "待办",
      in_progress: "进行中",
      done: "已完成",
    },
    taskPriority: {
      low: "低",
      medium: "中",
      high: "高",
    },
    home: {
      eyebrow: "ClientFlow V1.5 · AI 驱动多租户 CRM",
      subtitle:
        "面向自由职业者与小型工作室的轻量 CRM 与项目管理平台：将非结构化客户需求一键转化为客户档案、项目预算、任务清单与实时营收看板。",
      cardTitle: "打通从客户线索到营收看板的完整闭环",
      cardDescription: "用户 → 客户 → 项目 → 任务 → 仪表盘，由 PostgreSQL 按账号严格多租户隔离。",
      highlights: [
        "AI 需求立项与拆解：将零散客户邮件或微信需求自动转化为客户、项目、交付任务与商业风险提示",
        "统一客户目录：集中管理联系人信息、备注与历史关联项目",
        "项目与预算跟踪：支持状态流转、合同金额、排期与数据库级外键防误删保护",
        "任务协同与自动进度：按优先级管理交付项，一键标记完成即可自动刷新项目进度",
        "实时营收仪表盘：一屏掌握已确认营收、在途管线金额与临期/逾期提醒",
        "行级安全策略（RLS）：所有数据表均启用仅限本人访问策略与服务端会话鉴权",
      ],
    },
    demo: {
      bannerTitle: "交互式演示模式",
      bannerBody:
        "无需注册，在浏览器沙盒中安全体验示例数据与 AI 需求立项；刷新页面即恢复初始状态。",
      resetSampleData: "重置示例数据",
      dashboardTitle: "仪表盘",
      dashboardSubtitle: "基于示例数据的实时营收指标、项目进度与近期截止提醒。",
      tryAiBriefIntake: "体验 AI 需求立项",
      intakeAddedTitle: "已将 AI 立项方案写入演示工作台",
      completedRevenue: "已确认营收",
      pipelinePrefix: "在途管线：",
      totalClients: "客户总数",
      sampleAgencyRoster: "示例工作室客户名录",
      activeProjects: "活跃项目",
      activeProjectsHint: "包含规划中、进行中与暂停",
      openTasks: "待完成任务",
      openTasksHint: "在任务页勾选完成可实时联动更新",
      recentProjects: "近期项目",
      recentProjectsDesc: "项目进度条根据任务完成状态自动计算。",
      noTasks: "暂无任务",
      doneSuffix: "已完成",
      upcomingDeadlines: "近期截止提醒",
      upcomingDeadlinesDesc: "按截止日期排序的未完成项目与任务。",
      kindProject: "项目",
      kindTask: "任务",
      overduePrefix: "已逾期 ·",
      duePrefix: "截止",
      clientsTitle: "客户目录",
      clientsSubtitle: "示例客户联系人与公司信息。",
      projectsTitle: "项目管理",
      projectsSubtitle: "根据演示任务实时计算交付进度的项目列表。",
      tasksTitle: "任务清单",
      tasksSubtitle: "点击「标记完成」或「重新打开」，实时查看项目进度与仪表盘指标联动变化。",
      markDone: "标记完成",
      reopen: "重新打开",
      percentDoneSuffix: "已完成",
    },
    ai: {
      badgeIntake: "AI 需求立项引擎",
      badgeTrust: "Zod 强校验 · 人机协同复核 · 支持自带 Key (BYOK)",
      pageTitle: "AI 需求立项工作台",
      pageSubtitle:
        "粘贴任意中英文客户邮件、微信沟通记录或会议纪要。ClientFlow 自动提取客户档案、项目预算排期、带优先级的交付任务与商业风险提示，由你人工确认后再写入工作台。",
      errorTitle: "无法完成本次解析",
      step1Title: "1. 粘贴客户原始需求",
      step1Desc: "可直接点击下方样例一键体验，或粘贴你自己的真实客户需求（支持中英文）。",
      briefLabel: "客户需求 / 邮件 / 会议纪要",
      briefPlaceholder: "粘贴客户发来的需求描述、邮件正文或微信聊天整理...",
      byokTitleOptional: "使用你自己的 API Key（BYOK · 可选）",
      byokActivePrefix: "已启用自带密钥 (BYOK)",
      byokSandboxHint: "留空则免费使用内置沙盒解析器",
      clearKey: "清除密钥",
      configureKey: "配置 API Key",
      hideKeySettings: "收起密钥设置",
      providerPreset: "模型服务商预设",
      yourApiKey: "你的 API Key",
      baseUrlLabel: "接口 Base URL（仅限公网 HTTPS）",
      modelLabel: "模型名称",
      securityNotice:
        "你的 API Key 仅保留在当前浏览器标签页内存中（绝不写入 localStorage、Cookie 或数据库），仅在本次请求经 HTTPS 转发且服务端不记录任何日志。刷新页面即刻清除。",
      noWriteHint: "在下方人工复核并点击确认前，系统不会向你的工作台写入任何数据。",
      analyzingBtn: "正在解析需求...",
      generateBtn: "生成结构化立项方案",
      generateByokBtn: "使用你的 API Key 实时解析",
      step2Title: "2. 人工复核与编辑立项草案",
      badgeLiveByok: "实时大模型 (BYOK)",
      badgeLive: "实时大模型",
      badgeSandbox: "沙盒解析器",
      tokensSuffix: "tokens",
      assumptionsTitle: "范围假设（Scope Assumptions）",
      noAssumptions: "暂未标记额外范围假设。",
      risksTitle: "商业与交付风险（Commercial Risks）",
      noRisks: "暂未发现明显商业风险。",
      clientProfileTitle: "客户档案",
      clientProfileDescWorkspace: "可关联已有客户，或根据提取结果新建客户档案。",
      clientProfileDescDemo: "保存前请核对提取出的客户联系信息。",
      clientTargetLabel: "归属客户",
      createNewClientOption: "根据方案新建客户",
      existingClientLinkedNotice: "新建的项目和任务将直接关联到你选择的已有客户。",
      clientName: "客户姓名",
      company: "公司 / 团队",
      email: "邮箱",
      phone: "联系电话",
      projectScopeTitle: "项目范围与报价估算",
      projectScopeDesc: "可自由调整项目名称、预估金额、初始状态或起止日期。",
      projectName: "项目名称",
      estimatedValue: "预估金额（USD）",
      initialStatus: "初始状态",
      startDate: "开始日期",
      dueDate: "截止日期",
      deliverableTasksTitle: "交付任务清单",
      deliverableTasksDesc: "确认入库前可任意编辑、调整优先级、增删交付任务。",
      addTask: "添加任务",
      taskPrefix: "任务",
      taskTitlePlaceholder: "输入交付任务标题",
      priorityLabel: "优先级",
      discardDraft: "放弃草案",
      creatingBtn: "正在创建记录...",
      approveDemoBtn: "确认并写入演示工作台",
      approveWorkspaceBtn: "确认并创建到工作台",
    },
  },
};
