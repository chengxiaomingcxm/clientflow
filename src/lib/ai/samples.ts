/**
 * AI 需求立项工作台内置的一键演示样例（覆盖英文外包邮件、SaaS MVP 需求与中文定制需求）。
 */
export type SampleBrief = {
  id: string;
  label: string;
  description: string;
  content: string;
};

export const SAMPLE_BRIEFS: readonly SampleBrief[] = [
  {
    id: "saas-redesign",
    label: "SaaS Website Redesign Email",
    description: "Agency inbound email with budget, contact, and deliverables",
    content: `Subject: Q1 Marketing Site & Pricing Page Redesign
From: Sarah Chen (Vertex Analytics) <sarah@vertexanalytics.io>
Phone: +1 (415) 555-0189

Hi there,
We are preparing for our Series A launch and want to redesign our marketing site before 2027-01-15. Budget is around $12,500.

Key deliverables we need:
- Audit existing conversion funnel and wireframe new landing & pricing pages (urgent)
- Build responsive Next.js marketing pages with interactive pricing calculator
- Implement Stripe checkout handoff & analytics tracking
- Run Core Web Vitals, SEO metadata, and accessibility sign-off before launch

Let us know if you can start this week!`,
  },
  {
    id: "ai-doc-portal",
    label: "Client Portal MVP Brief",
    description: "Multi-tenant SaaS MVP request with tight scope",
    content: `Client: David Park
Company: Crestline Advisory
Email: david@crestline.co
Project: Investor Reporting & Document Portal

We need a secure client portal MVP by 2027-02-10. Target budget is $18,000.
Scope:
1. Multi-tenant authentication and role-based document access (critical)
2. Quarterly PDF report upload with automated summary preview
3. Client dashboard showing portfolio KPIs and download history
4. Production deployment on Vercel + Supabase with security review`,
  },
  {
    id: "cn-studio-brief",
    label: "中文客户微信需求",
    description: "口语化中文项目定制沟通记录",
    content: `项目名称：星河设计工作室官网与预约系统
客户：林晓峰
公司：星河视觉设计
邮箱：lin@xinghedesign.cn
电话：138-0013-8821

你好，我们想在 2027年1月20日 之前上线新版品牌官网和在线项目咨询预约后台，预算大概 3.5万。
核心功能需求：
- 品牌首页与作品集瀑布流展示（支持移动端自适应）
- 客户在线提交需求表单与自动邮件通知（核心）
- 内部线索看板与项目报价状态跟踪
- 生产环境部署、域名绑定与性能安全验收`,
  },
];
