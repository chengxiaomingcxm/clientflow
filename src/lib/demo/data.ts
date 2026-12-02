import type {
  ProjectStatus,
  TaskPriority,
  TaskStatus,
  TeamMemberStatus,
  TeamRole,
} from "@/types/database";

/**
 * ClientFlow Demo 模式只读演示数据（Phase 6）。
 *
 * 完全在内存中运行，不触碰任何数据库表、不绕过 RLS、不暴露任何凭据，
 * 供访客在 `/demo` 零门槛体验完整业务链路（Client -> Project -> Task -> Dashboard）。
 */

export type DemoClient = {
  id: string;
  name: string;
  company: string | null;
  email: string;
  phone: string;
};

export type DemoProject = {
  id: string;
  clientId: string;
  clientName: string;
  name: string;
  status: ProjectStatus;
  value: number;
  startDate: string;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
};

export type DemoTask = {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
};

export const DEMO_TODAY = "2026-11-28";

export const DEMO_CLIENTS: readonly DemoClient[] = [
  {
    id: "demo-client-1",
    name: "Elena Rostova",
    company: "Northwind Studio",
    email: "elena@northwind.example",
    phone: "+1 (415) 555-0142",
  },
  {
    id: "demo-client-2",
    name: "Marcus Chen",
    company: "Harbor Health",
    email: "marcus@harborhealth.example",
    phone: "+1 (206) 555-0198",
  },
  {
    id: "demo-client-3",
    name: "Sofia Alvarez",
    company: "Lumen Coffee Roasters",
    email: "sofia@lumencoffee.example",
    phone: "+1 (512) 555-0117",
  },
];

export const DEMO_PROJECTS: readonly DemoProject[] = [
  {
    id: "demo-project-1",
    clientId: "demo-client-1",
    clientName: "Northwind Studio",
    name: "Brand & Marketing Redesign",
    status: "in_progress",
    value: 8500,
    startDate: "2026-11-01",
    dueDate: "2026-12-15",
    createdAt: "2026-11-01T09:00:00Z",
    updatedAt: "2026-11-27T16:30:00Z",
  },
  {
    id: "demo-project-2",
    clientId: "demo-client-2",
    clientName: "Harbor Health",
    name: "Patient Intake Portal",
    status: "completed",
    value: 14200,
    startDate: "2026-09-10",
    dueDate: "2026-11-10",
    createdAt: "2026-09-10T10:00:00Z",
    updatedAt: "2026-11-10T18:00:00Z",
  },
  {
    id: "demo-project-3",
    clientId: "demo-client-3",
    clientName: "Lumen Coffee Roasters",
    name: "Subscription Storefront",
    status: "planning",
    value: 6400,
    startDate: "2026-12-01",
    dueDate: "2027-01-20",
    createdAt: "2026-11-20T11:00:00Z",
    updatedAt: "2026-11-26T14:15:00Z",
  },
  {
    id: "demo-project-4",
    clientId: "demo-client-1",
    clientName: "Northwind Studio",
    name: "Legacy Migration Pitch",
    status: "cancelled",
    value: 3000,
    startDate: "2026-10-01",
    dueDate: "2026-10-20",
    createdAt: "2026-10-01T08:00:00Z",
    updatedAt: "2026-10-12T12:00:00Z",
  },
];

export const INITIAL_DEMO_TASKS: readonly DemoTask[] = [
  {
    id: "demo-task-1",
    projectId: "demo-project-1",
    projectName: "Brand & Marketing Redesign",
    title: "Finalize homepage typography & color tokens",
    status: "done",
    priority: "high",
    dueDate: "2026-11-18",
  },
  {
    id: "demo-task-2",
    projectId: "demo-project-1",
    projectName: "Brand & Marketing Redesign",
    title: "Build responsive case study grid",
    status: "in_progress",
    priority: "high",
    dueDate: "2026-11-25",
  },
  {
    id: "demo-task-3",
    projectId: "demo-project-1",
    projectName: "Brand & Marketing Redesign",
    title: "Run Lighthouse & accessibility audit",
    status: "todo",
    priority: "medium",
    dueDate: "2026-12-10",
  },
  {
    id: "demo-task-4",
    projectId: "demo-project-2",
    projectName: "Patient Intake Portal",
    title: "Production handoff & security sign-off",
    status: "done",
    priority: "high",
    dueDate: "2026-11-08",
  },
  {
    id: "demo-task-5",
    projectId: "demo-project-3",
    projectName: "Subscription Storefront",
    title: "Draft checkout flow wireframes",
    status: "todo",
    priority: "medium",
    dueDate: "2026-12-05",
  },
];

export type DemoTeamMember = {
  id: string;
  email: string;
  fullName: string;
  role: TeamRole;
  status: TeamMemberStatus;
};

export type DemoInvoice = {
  id: string;
  date: string;
  planLabel: string;
  amountCents: number;
  status: "paid" | "open";
};

export const INITIAL_DEMO_TEAM_MEMBERS: readonly DemoTeamMember[] = [
  {
    id: "demo-member-1",
    email: "alex@clientflow.studio",
    fullName: "Alex Rivera",
    role: "owner",
    status: "active",
  },
  {
    id: "demo-member-2",
    email: "priya@clientflow.studio",
    fullName: "Priya Nair",
    role: "admin",
    status: "active",
  },
  {
    id: "demo-member-3",
    email: "daniel@clientflow.studio",
    fullName: "Daniel Brooks",
    role: "member",
    status: "active",
  },
  {
    id: "demo-member-4",
    email: "finance@clientflow.studio",
    fullName: "Claire Lin",
    role: "viewer",
    status: "invited",
  },
];

export const INITIAL_DEMO_INVOICES: readonly DemoInvoice[] = [
  {
    id: "in_demo_202611",
    date: "2026-11-01",
    planLabel: "Pro Plan (Monthly)",
    amountCents: 1900,
    status: "paid",
  },
  {
    id: "in_demo_202610",
    date: "2026-10-01",
    planLabel: "Pro Plan (Monthly)",
    amountCents: 1900,
    status: "paid",
  },
  {
    id: "in_demo_202609",
    date: "2026-09-01",
    planLabel: "Pro Plan (Monthly)",
    amountCents: 1900,
    status: "paid",
  },
];
