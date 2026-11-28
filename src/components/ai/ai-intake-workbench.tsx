"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState, useTransition } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SAMPLE_BRIEFS } from "@/lib/ai/samples";
import { cn } from "@/lib/utils";
import {
  AI_BRIEF_MAX_LENGTH,
  AI_BYOK_PRESETS,
  AI_INTAKE_PROJECT_STATUSES,
  AI_PROPOSAL_MAX_TASKS,
  aiByokOverrideSchema,
  aiIntakeCommitSchema,
  type AiByokOverride,
  type AiByokPresetId,
  type AiIntakeCommitInput,
  type AiIntakeMeta,
  type AiIntakeProposal,
} from "@/lib/validation/ai-intake";
import { PROJECT_STATUS_LABELS } from "@/lib/validation/projects";
import { TASK_PRIORITIES, TASK_PRIORITY_LABELS } from "@/lib/validation/tasks";
import type { TaskPriority } from "@/types/database";

/**
 * AI 需求立项与工作量拆解交互工作台（Human-in-the-Loop + BYOK）。
 *
 * 复用场景：
 *  - `mode="demo"`：在 `/demo` 沙盒中调用 `/api/ai/demo-intake`，默认零成本沙盒运行，
 *    也支持客户通过 BYOK 折叠面板填入自己的 API Key 实时测试真实 LLM，确认后直接写入内存 Demo 工作台；
 *  - `mode="workspace"`：在受保护区 `/ai-intake` 中调用 Server Actions，确认后按当前租户 RLS 写入 PostgreSQL。
 */

export type ExistingClientOption = {
  id: string;
  name: string;
  company: string | null;
};

export type AnalyzeHandlerResult =
  | {
      ok: true;
      proposal: AiIntakeProposal;
      meta: AiIntakeMeta;
    }
  | {
      ok: false;
      message: string;
    };

export type CommitHandlerResult = {
  ok: boolean;
  message?: string;
};

type EditableTask = {
  key: string;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string;
};

type EditableDraft = {
  summary: string;
  existingClientId: string;
  client: {
    name: string;
    company: string;
    email: string;
    phone: string;
    notes: string;
  };
  project: {
    name: string;
    description: string;
    status: (typeof AI_INTAKE_PROJECT_STATUSES)[number];
    value: string;
    startDate: string;
    dueDate: string;
  };
  tasks: EditableTask[];
  assumptions: string[];
  risks: string[];
};

function createDraftFromProposal(proposal: AiIntakeProposal): EditableDraft {
  return {
    summary: proposal.summary,
    existingClientId: "",
    client: {
      name: proposal.client.name,
      company: proposal.client.company ?? "",
      email: proposal.client.email ?? "",
      phone: proposal.client.phone ?? "",
      notes: proposal.client.notes ?? "",
    },
    project: {
      name: proposal.project.name,
      description: proposal.project.description ?? "",
      status: proposal.project.status,
      value: String(proposal.project.value),
      startDate: proposal.project.startDate ?? "",
      dueDate: proposal.project.dueDate ?? "",
    },
    tasks: proposal.tasks.map((task, index) => ({
      key: `task-${index}-${Date.now()}`,
      title: task.title,
      description: task.description ?? "",
      priority: task.priority,
      dueDate: task.dueDate ?? "",
    })),
    assumptions: proposal.assumptions,
    risks: proposal.risks,
  };
}

export type AiIntakeWorkbenchProps = {
  mode: "demo" | "workspace";
  existingClients?: readonly ExistingClientOption[];
  onAnalyze: (brief: string, byok: AiByokOverride | null) => Promise<AnalyzeHandlerResult>;
  onCommit: (payload: AiIntakeCommitInput) => Promise<CommitHandlerResult | void>;
};

export function AiIntakeWorkbench({
  mode,
  existingClients = [],
  onAnalyze,
  onCommit,
}: AiIntakeWorkbenchProps) {
  const [brief, setBrief] = useState<string>(SAMPLE_BRIEFS[0].content);
  const [draft, setDraft] = useState<EditableDraft | null>(null);
  const [meta, setMeta] = useState<AiIntakeMeta | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCommitting, startCommitTransition] = useTransition();

  // BYOK（Bring Your Own Key）状态仅保存在当前标签页内存中，绝不写入 localStorage / Cookie
  const [byokOpen, setByokOpen] = useState(false);
  const [byokPresetId, setByokPresetId] = useState<AiByokPresetId>(AI_BYOK_PRESETS[0].id);
  const [byokApiKey, setByokApiKey] = useState("");
  const [byokBaseUrl, setByokBaseUrl] = useState(AI_BYOK_PRESETS[0].baseUrl);
  const [byokModel, setByokModel] = useState(AI_BYOK_PRESETS[0].defaultModel);

  const activePreset =
    AI_BYOK_PRESETS.find((preset) => preset.id === byokPresetId) ?? AI_BYOK_PRESETS[0];
  const hasByokKey = byokApiKey.trim().length > 0;

  function handlePresetChange(nextId: AiByokPresetId) {
    setByokPresetId(nextId);
    const preset = AI_BYOK_PRESETS.find((item) => item.id === nextId);
    if (preset && nextId !== "custom") {
      setByokBaseUrl(preset.baseUrl);
      setByokModel(preset.defaultModel);
    }
    setErrorMessage(null);
  }

  function handleClearByok() {
    setByokApiKey("");
    setErrorMessage(null);
  }

  async function handleAnalyze(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    let byokPayload: AiByokOverride | null = null;
    if (hasByokKey) {
      const parsedByok = aiByokOverrideSchema.safeParse({
        apiKey: byokApiKey,
        baseUrl: byokBaseUrl,
        model: byokModel,
      });

      if (!parsedByok.success) {
        setErrorMessage(
          parsedByok.error.issues[0]?.message ??
            "Check your API key, HTTPS base URL, and model name.",
        );
        return;
      }

      byokPayload = parsedByok.data;
    }

    setIsAnalyzing(true);

    try {
      const result = await onAnalyze(brief, byokPayload);
      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }

      setDraft(createDraftFromProposal(result.proposal));
      setMeta(result.meta);
    } catch {
      setErrorMessage("Could not analyze this brief right now. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleAddTask() {
    setDraft((current) => {
      if (!current || current.tasks.length >= AI_PROPOSAL_MAX_TASKS) {
        return current;
      }
      return {
        ...current,
        tasks: [
          ...current.tasks,
          {
            key: `task-new-${Date.now()}-${current.tasks.length}`,
            title: "",
            description: "",
            priority: "medium",
            dueDate: current.project.dueDate,
          },
        ],
      };
    });
  }

  function handleRemoveTask(taskKey: string) {
    setDraft((current) => {
      if (!current || current.tasks.length <= 1) {
        return current;
      }
      return {
        ...current,
        tasks: current.tasks.filter((task) => task.key !== taskKey),
      };
    });
  }

  function handleUpdateTask(
    taskKey: string,
    patch: Partial<Pick<EditableTask, "title" | "priority" | "dueDate">>,
  ) {
    setDraft((current) => {
      if (!current) return current;
      return {
        ...current,
        tasks: current.tasks.map((task) => (task.key === taskKey ? { ...task, ...patch } : task)),
      };
    });
  }

  function handleCommit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;

    setErrorMessage(null);

    const parsed = aiIntakeCommitSchema.safeParse({
      existingClientId: draft.existingClientId,
      client: draft.client,
      project: draft.project,
      tasks: draft.tasks.map((task) => ({
        title: task.title,
        description: task.description,
        priority: task.priority,
        dueDate: task.dueDate,
      })),
    });

    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Please review the highlighted fields before saving.",
      );
      return;
    }

    startCommitTransition(async () => {
      const outcome = await onCommit(parsed.data);
      if (outcome && !outcome.ok && outcome.message) {
        setErrorMessage(outcome.message);
      }
    });
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/60 px-2.5 py-0.5 text-xs font-medium text-foreground">
            <Sparkles className="size-3.5" aria-hidden="true" />
            AI Brief-to-Project Intake
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Zod-validated · Human-in-the-loop · BYOK ready
          </span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">AI Project Intake</h1>
        <p className="text-muted-foreground">
          Paste any unstructured client email, inquiry, or meeting note. ClientFlow extracts a
          structured client record, project estimate, prioritized tasks, and scope risks for your
          review before saving.
        </p>
      </header>

      {errorMessage ? (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Unable to complete intake</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>1. Paste Client Brief</h2>
          </CardTitle>
          <CardDescription>
            Choose a sample inquiry or paste your own text (English or Chinese).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAnalyze} className="space-y-4">
            <div className="flex flex-wrap gap-2" aria-label="Sample client briefs">
              {SAMPLE_BRIEFS.map((sample) => (
                <Button
                  key={sample.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setBrief(sample.content);
                    setErrorMessage(null);
                  }}
                >
                  {sample.label}
                </Button>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="ai-brief-input">Client brief / email / meeting notes</Label>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {brief.length} / {AI_BRIEF_MAX_LENGTH}
                </span>
              </div>
              <Textarea
                id="ai-brief-input"
                value={brief}
                onChange={(event) => setBrief(event.target.value)}
                rows={9}
                maxLength={AI_BRIEF_MAX_LENGTH}
                placeholder="Paste a client email, RFP summary, or discovery call notes..."
                required
              />
            </div>

            <div className="rounded-lg border bg-muted/20 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <KeyRound className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="font-medium">
                    {hasByokKey
                      ? `BYOK active · ${activePreset.label} (${byokModel})`
                      : "Use your own API key (BYOK · Optional)"}
                  </span>
                  {!hasByokKey ? (
                    <span className="text-xs text-muted-foreground">
                      Leave empty to run the free Sandbox Parser
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  {hasByokKey ? (
                    <Button type="button" variant="ghost" size="sm" onClick={handleClearByok}>
                      Clear key
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-expanded={byokOpen}
                    onClick={() => setByokOpen((open) => !open)}
                  >
                    {byokOpen ? (
                      <>
                        Hide key settings
                        <ChevronUp className="size-4" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        Configure API key
                        <ChevronDown className="size-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {byokOpen ? (
                <div className="mt-4 space-y-4 border-t pt-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="ai-byok-preset">Provider preset</Label>
                      <select
                        id="ai-byok-preset"
                        value={byokPresetId}
                        onChange={(event) =>
                          handlePresetChange(event.target.value as AiByokPresetId)
                        }
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        {AI_BYOK_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ai-byok-key">Your API key</Label>
                      <Input
                        id="ai-byok-key"
                        type="password"
                        autoComplete="off"
                        spellCheck={false}
                        value={byokApiKey}
                        onChange={(event) => setByokApiKey(event.target.value)}
                        placeholder={activePreset.keyPlaceholder}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="ai-byok-base-url">API Base URL (HTTPS)</Label>
                      <Input
                        id="ai-byok-base-url"
                        type="url"
                        autoComplete="off"
                        spellCheck={false}
                        value={byokBaseUrl}
                        onChange={(event) => setByokBaseUrl(event.target.value)}
                        placeholder="https://api.openai.com/v1"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ai-byok-model">Model</Label>
                      <Input
                        id="ai-byok-model"
                        autoComplete="off"
                        spellCheck={false}
                        value={byokModel}
                        onChange={(event) => setByokModel(event.target.value)}
                        placeholder="gpt-4o-mini"
                      />
                    </div>
                  </div>

                  <p className="flex items-start gap-2 rounded-md border bg-background px-3 py-2 text-xs text-muted-foreground">
                    <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Your key stays strictly in this browser tab&apos;s memory (never saved to
                      localStorage, cookies, or database) and is forwarded over HTTPS solely for
                      this request without server logging. Refreshing the page clears it
                      immediately.
                    </span>
                  </p>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Nothing is written to your workspace until you review and approve the proposal
                below.
              </p>
              <Button type="submit" disabled={isAnalyzing || brief.trim().length < 10}>
                <Sparkles className="size-4" aria-hidden="true" />
                {isAnalyzing
                  ? "Analyzing brief..."
                  : hasByokKey
                    ? "Generate with Your API Key"
                    : "Generate Structured Plan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {draft && meta ? (
        <form onSubmit={handleCommit} className="space-y-6" aria-label="AI intake proposal review">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>
                  <h2>2. Review &amp; Edit Structured Proposal</h2>
                </CardTitle>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 font-medium",
                      meta.mode === "llm"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-800",
                    )}
                  >
                    {meta.mode === "llm"
                      ? meta.keySource === "byok"
                        ? `Live LLM (BYOK) · ${meta.model}`
                        : `Live LLM · ${meta.model}`
                      : `Sandbox Parser · ${meta.model}`}
                  </span>
                  <span className="rounded-full border px-2 py-0.5 text-muted-foreground tabular-nums">
                    {meta.latencyMs}ms
                  </span>
                  {meta.usage ? (
                    <span className="rounded-full border px-2 py-0.5 text-muted-foreground tabular-nums">
                      {meta.usage.totalTokens} tokens
                    </span>
                  ) : null}
                </div>
              </div>
              <CardDescription>{draft.summary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {meta.notice ? (
                <p className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  {meta.notice}
                </p>
              ) : null}

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                    <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
                    Scope Assumptions
                  </div>
                  <ul className="space-y-1.5 text-sm text-muted-foreground">
                    {draft.assumptions.length > 0 ? (
                      draft.assumptions.map((item, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span aria-hidden="true">&bull;</span>
                          <span>{item}</span>
                        </li>
                      ))
                    ) : (
                      <li>No extra assumptions flagged.</li>
                    )}
                  </ul>
                </div>

                <div className="rounded-lg border p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                    <AlertTriangle className="size-4 text-amber-600" aria-hidden="true" />
                    Commercial &amp; Delivery Risks
                  </div>
                  <ul className="space-y-1.5 text-sm text-muted-foreground">
                    {draft.risks.length > 0 ? (
                      draft.risks.map((item, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span aria-hidden="true">&bull;</span>
                          <span>{item}</span>
                        </li>
                      ))
                    ) : (
                      <li>No major commercial risks detected.</li>
                    )}
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>
                  <h3>Client Profile</h3>
                </CardTitle>
                <CardDescription>
                  {mode === "workspace" && existingClients.length > 0
                    ? "Attach to an existing client or create a new client record."
                    : "Verify extracted client contact fields before saving."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {mode === "workspace" && existingClients.length > 0 ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="ai-existing-client">Client target</Label>
                    <select
                      id="ai-existing-client"
                      value={draft.existingClientId}
                      onChange={(event) =>
                        setDraft((current) =>
                          current ? { ...current, existingClientId: event.target.value } : current,
                        )
                      }
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <option value="">Create new client from proposal</option>
                      {existingClients.map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.name}
                          {client.company ? ` (${client.company})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                {draft.existingClientId === "" ? (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="ai-client-name">Client name</Label>
                        <Input
                          id="ai-client-name"
                          value={draft.client.name}
                          onChange={(event) =>
                            setDraft((current) =>
                              current
                                ? {
                                    ...current,
                                    client: { ...current.client, name: event.target.value },
                                  }
                                : current,
                            )
                          }
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="ai-client-company">Company</Label>
                        <Input
                          id="ai-client-company"
                          value={draft.client.company}
                          onChange={(event) =>
                            setDraft((current) =>
                              current
                                ? {
                                    ...current,
                                    client: { ...current.client, company: event.target.value },
                                  }
                                : current,
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="ai-client-email">Email</Label>
                        <Input
                          id="ai-client-email"
                          type="email"
                          value={draft.client.email}
                          onChange={(event) =>
                            setDraft((current) =>
                              current
                                ? {
                                    ...current,
                                    client: { ...current.client, email: event.target.value },
                                  }
                                : current,
                            )
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="ai-client-phone">Phone</Label>
                        <Input
                          id="ai-client-phone"
                          value={draft.client.phone}
                          onChange={(event) =>
                            setDraft((current) =>
                              current
                                ? {
                                    ...current,
                                    client: { ...current.client, phone: event.target.value },
                                  }
                                : current,
                            )
                          }
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                    The new project and tasks will be linked to the selected existing client.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  <h3>Project Scope &amp; Estimate</h3>
                </CardTitle>
                <CardDescription>
                  Adjust budget, status, or delivery dates as needed.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ai-project-name">Project name</Label>
                  <Input
                    id="ai-project-name"
                    value={draft.project.name}
                    onChange={(event) =>
                      setDraft((current) =>
                        current
                          ? {
                              ...current,
                              project: { ...current.project, name: event.target.value },
                            }
                          : current,
                      )
                    }
                    required
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ai-project-value">Estimated value (USD)</Label>
                    <Input
                      id="ai-project-value"
                      inputMode="decimal"
                      value={draft.project.value}
                      onChange={(event) =>
                        setDraft((current) =>
                          current
                            ? {
                                ...current,
                                project: { ...current.project, value: event.target.value },
                              }
                            : current,
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ai-project-status">Initial status</Label>
                    <select
                      id="ai-project-status"
                      value={draft.project.status}
                      onChange={(event) =>
                        setDraft((current) =>
                          current
                            ? {
                                ...current,
                                project: {
                                  ...current.project,
                                  status: event.target
                                    .value as (typeof AI_INTAKE_PROJECT_STATUSES)[number],
                                },
                              }
                            : current,
                        )
                      }
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {AI_INTAKE_PROJECT_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {PROJECT_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ai-project-start">Start date</Label>
                    <Input
                      id="ai-project-start"
                      type="date"
                      value={draft.project.startDate}
                      onChange={(event) =>
                        setDraft((current) =>
                          current
                            ? {
                                ...current,
                                project: { ...current.project, startDate: event.target.value },
                              }
                            : current,
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ai-project-due">Due date</Label>
                    <Input
                      id="ai-project-due"
                      type="date"
                      value={draft.project.dueDate}
                      onChange={(event) =>
                        setDraft((current) =>
                          current
                            ? {
                                ...current,
                                project: { ...current.project, dueDate: event.target.value },
                              }
                            : current,
                        )
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>
                    <h3>Deliverable Tasks ({draft.tasks.length})</h3>
                  </CardTitle>
                  <CardDescription>
                    Edit, prioritize, add, or remove tasks before approving creation.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddTask}
                  disabled={draft.tasks.length >= AI_PROPOSAL_MAX_TASKS}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Add task
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {draft.tasks.map((task, index) => (
                <div
                  key={task.key}
                  className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_130px_150px_auto] sm:items-end"
                >
                  <div className="space-y-1">
                    <Label htmlFor={`ai-task-title-${index}`}>Task {index + 1}</Label>
                    <Input
                      id={`ai-task-title-${index}`}
                      value={task.title}
                      onChange={(event) =>
                        handleUpdateTask(task.key, { title: event.target.value })
                      }
                      placeholder="Deliverable title"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`ai-task-priority-${index}`}>Priority</Label>
                    <select
                      id={`ai-task-priority-${index}`}
                      value={task.priority}
                      onChange={(event) =>
                        handleUpdateTask(task.key, {
                          priority: event.target.value as TaskPriority,
                        })
                      }
                      className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {TASK_PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {TASK_PRIORITY_LABELS[priority]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`ai-task-due-${index}`}>Due date</Label>
                    <Input
                      id={`ai-task-due-${index}`}
                      type="date"
                      value={task.dueDate}
                      onChange={(event) =>
                        handleUpdateTask(task.key, { dueDate: event.target.value })
                      }
                    />
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveTask(task.key)}
                    disabled={draft.tasks.length <= 1}
                    aria-label={`Remove task ${index + 1}`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDraft(null);
                setMeta(null);
                setErrorMessage(null);
              }}
            >
              Discard draft
            </Button>
            <Button type="submit" disabled={isCommitting}>
              {isCommitting
                ? "Creating records..."
                : mode === "demo"
                  ? "Approve & Add to Demo Workspace"
                  : "Approve & Create in Workspace"}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
