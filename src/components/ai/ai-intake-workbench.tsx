"use client";

import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { analyzeDraftReview, type DraftFieldSource } from "@/lib/ai/draft-review";
import {
  buildDefaultValidUntil,
  buildProposalFilename,
  buildProposalMarkdown,
  computePaymentMilestones,
  DEFAULT_PAYMENT_SPLIT,
  getSampleProposalInput,
  normalizePaymentSplit,
  PAYMENT_SPLIT_PRESETS,
  validatePaymentSplit,
  type PaymentSplit,
  type ProposalExportInput,
} from "@/lib/ai/proposal-export";
import { SAMPLE_BRIEFS } from "@/lib/ai/samples";
import { PERSONAL_WEBSITE_URL, UPWORK_PROFILE_URL } from "@/lib/contact";
import { formatProjectValue } from "@/lib/projects/form-state";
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
import { TASK_PRIORITIES } from "@/lib/validation/tasks";
import type { TaskPriority } from "@/types/database";

/**
 * AI 需求立项与工作量拆解交互工作台（Human-in-the-Loop + BYOK + 中英双语）。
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
  /** 每次生成草稿对应的稳定幂等键，确保重试或重复点击不会创建重复项目。 */
  idempotencyKey: string;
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
  paymentSplit: PaymentSplit;
  validUntil: string;
  scopeNotes: string;
};

function generateDraftIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `intake-${crypto.randomUUID()}`;
  }
  return `intake-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function createDraftFromProposal(proposal: AiIntakeProposal): EditableDraft {
  return {
    idempotencyKey: generateDraftIdempotencyKey(),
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
    paymentSplit: { ...DEFAULT_PAYMENT_SPLIT },
    validUntil: buildDefaultValidUntil(),
    scopeNotes: proposal.project.description ?? "",
  };
}

export type AiIntakeWorkbenchProps = {
  mode: "demo" | "workspace";
  existingClients?: readonly ExistingClientOption[];
  /** 可选：从外部（如 Demo 首屏主路径）预选的样例需求内容。 */
  initialBrief?: string;
  /** 可选：每次递增时自动使用当前 `initialBrief` 触发一次解析。 */
  autoAnalyzeNonce?: number;
  /** 可选：每次递增时打开内置报价单样例预览。 */
  openSamplePreviewNonce?: number;
  /** 可选：当用户预览或导出报价单时回调。 */
  onProposalExported?: () => void;
  onAnalyze: (brief: string, byok: AiByokOverride | null) => Promise<AnalyzeHandlerResult>;
  onCommit: (payload: AiIntakeCommitInput) => Promise<CommitHandlerResult | void>;
};

const ANALYSIS_STAGES = [
  { id: "entity", en: "Extracting client & stakeholders", zh: "识别客户与联系人信息" },
  { id: "scope", en: "Estimating scope, budget & timeline", zh: "估算项目范围、预算与排期" },
  { id: "risks", en: "Auditing commercial & delivery risks", zh: "扫描商业与交付风险" },
  { id: "tasks", en: "Structuring prioritized deliverables", zh: "拆解带优先级的交付任务" },
] as const;

export function AiIntakeWorkbench({
  mode,
  existingClients = [],
  initialBrief,
  autoAnalyzeNonce,
  openSamplePreviewNonce,
  onProposalExported,
  onAnalyze,
  onCommit,
}: AiIntakeWorkbenchProps) {
  const { locale, messages } = useLocale();
  const isZh = locale === "zh";
  const [brief, setBrief] = useState<string>(initialBrief ?? SAMPLE_BRIEFS[0].content);
  const [analyzedBrief, setAnalyzedBrief] = useState<string>(
    initialBrief ?? SAMPLE_BRIEFS[0].content,
  );
  const [draft, setDraft] = useState<EditableDraft | null>(null);
  const [meta, setMeta] = useState<AiIntakeMeta | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState(0);
  const [copiedProposal, setCopiedProposal] = useState(false);
  const [proposalPreviewMode, setProposalPreviewMode] = useState<"draft" | "sample" | null>(null);
  const [isCommitting, startCommitTransition] = useTransition();
  const lastAutoAnalyzeNonceRef = useRef<number | undefined>(undefined);
  const lastSamplePreviewNonceRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!isAnalyzing) {
      return;
    }

    const timer = window.setInterval(() => {
      setAnalysisStage((prev) => (prev < ANALYSIS_STAGES.length - 1 ? prev + 1 : prev));
    }, 240);

    return () => window.clearInterval(timer);
  }, [isAnalyzing]);

  useEffect(() => {
    if (!proposalPreviewMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProposalPreviewMode(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [proposalPreviewMode]);

  useEffect(() => {
    if (
      openSamplePreviewNonce !== undefined &&
      openSamplePreviewNonce > 0 &&
      lastSamplePreviewNonceRef.current !== openSamplePreviewNonce
    ) {
      lastSamplePreviewNonceRef.current = openSamplePreviewNonce;
      setProposalPreviewMode("sample");
    }
  }, [openSamplePreviewNonce]);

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

  async function runAnalysis(targetBrief: string, byokPayload: AiByokOverride | null) {
    setErrorMessage(null);
    setAnalysisStage(0);
    setIsAnalyzing(true);

    try {
      const result = await onAnalyze(targetBrief, byokPayload);
      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }

      setAnalyzedBrief(targetBrief);
      setDraft(createDraftFromProposal(result.proposal));
      setMeta(result.meta);
    } catch {
      setErrorMessage("Could not analyze this brief right now. Please try again.");
    } finally {
      setIsAnalyzing(false);
      setAnalysisStage(0);
    }
  }

  useEffect(() => {
    if (
      autoAnalyzeNonce !== undefined &&
      autoAnalyzeNonce > 0 &&
      lastAutoAnalyzeNonceRef.current !== autoAnalyzeNonce
    ) {
      lastAutoAnalyzeNonceRef.current = autoAnalyzeNonce;
      const targetBrief = initialBrief ?? SAMPLE_BRIEFS[0].content;
      setBrief(targetBrief);
      void runAnalysis(targetBrief, null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAnalyzeNonce, initialBrief]);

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

    await runAnalysis(brief, byokPayload);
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

  const draftReview = useMemo(() => {
    if (!draft) return null;
    return analyzeDraftReview(analyzedBrief, {
      existingClientId: draft.existingClientId,
      client: draft.client,
      project: draft.project,
      scopeNotes: draft.scopeNotes,
      tasksCount: draft.tasks.length,
    });
  }, [analyzedBrief, draft]);

  const paymentSplitCheck = useMemo(() => {
    if (!draft) return { valid: true, total: 100 };
    return validatePaymentSplit(draft.paymentSplit);
  }, [draft]);

  function buildExportPayloadFromDraft(currentDraft: EditableDraft): ProposalExportInput {
    const pendingLabels =
      draftReview?.pendingItems.map((item) => (isZh ? item.labelZh : item.labelEn)) ?? [];
    return {
      summary: currentDraft.summary,
      client: currentDraft.client,
      project: currentDraft.project,
      tasks: currentDraft.tasks,
      assumptions: currentDraft.assumptions,
      risks: currentDraft.risks,
      paymentSplit: normalizePaymentSplit(currentDraft.paymentSplit),
      validUntil: currentDraft.validUntil,
      scopeNotes: currentDraft.scopeNotes,
      pendingConfirmations: pendingLabels,
    };
  }

  const activePreviewInput: ProposalExportInput | null =
    proposalPreviewMode === "sample"
      ? getSampleProposalInput(locale)
      : proposalPreviewMode === "draft" && draft
        ? buildExportPayloadFromDraft(draft)
        : null;

  async function handleCopyProposalMarkdown(overrideInput?: ProposalExportInput) {
    const targetInput = overrideInput ?? (draft ? buildExportPayloadFromDraft(draft) : null);
    if (!targetInput) return;
    const markdown = buildProposalMarkdown(targetInput, locale);
    try {
      await navigator.clipboard?.writeText(markdown);
      setCopiedProposal(true);
      onProposalExported?.();
      window.setTimeout(() => setCopiedProposal(false), 2000);
    } catch {
      setErrorMessage(
        isZh
          ? "无法访问剪贴板，请使用「下载 .md」或预览报价单。"
          : "Clipboard access denied. Try downloading the .md file instead.",
      );
    }
  }

  function handleDownloadProposalMarkdown(overrideInput?: ProposalExportInput) {
    const targetInput = overrideInput ?? (draft ? buildExportPayloadFromDraft(draft) : null);
    if (!targetInput) return;
    const markdown = buildProposalMarkdown(targetInput, locale);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = buildProposalFilename(targetInput.project.name);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    onProposalExported?.();
  }

  function handleCommit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;

    setErrorMessage(null);

    const parsed = aiIntakeCommitSchema.safeParse({
      idempotencyKey: draft.idempotencyKey,
      existingClientId: draft.existingClientId,
      client: draft.client,
      project: {
        ...draft.project,
        description: draft.scopeNotes.trim() || draft.project.description,
      },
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
            {messages.ai.badgeIntake}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            {messages.ai.badgeTrust}
          </span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">{messages.ai.pageTitle}</h1>
        <p className="text-muted-foreground">{messages.ai.pageSubtitle}</p>
      </header>

      {errorMessage ? (
        <Alert variant="destructive" role="alert">
          <AlertTitle>{messages.ai.errorTitle}</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{messages.ai.step1Title}</h2>
          </CardTitle>
          <CardDescription>{messages.ai.step1Desc}</CardDescription>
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
                <Label htmlFor="ai-brief-input">{messages.ai.briefLabel}</Label>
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
                placeholder={messages.ai.briefPlaceholder}
                required
              />
            </div>

            <div className="rounded-lg border bg-muted/20 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <KeyRound className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="font-medium">
                    {hasByokKey
                      ? `${messages.ai.byokActivePrefix} · ${activePreset.label} (${byokModel})`
                      : messages.ai.byokTitleOptional}
                  </span>
                  {!hasByokKey ? (
                    <span className="text-xs text-muted-foreground">
                      {messages.ai.byokSandboxHint}
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  {hasByokKey ? (
                    <Button type="button" variant="ghost" size="sm" onClick={handleClearByok}>
                      {messages.ai.clearKey}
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
                        {messages.ai.hideKeySettings}
                        <ChevronUp className="size-4" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        {messages.ai.configureKey}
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
                      <Label htmlFor="ai-byok-preset">{messages.ai.providerPreset}</Label>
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
                      <Label htmlFor="ai-byok-key">{messages.ai.yourApiKey}</Label>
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
                      <Label htmlFor="ai-byok-base-url">{messages.ai.baseUrlLabel}</Label>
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
                      <Label htmlFor="ai-byok-model">{messages.ai.modelLabel}</Label>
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
                    <span>{messages.ai.securityNotice}</span>
                  </p>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">{messages.ai.noWriteHint}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setProposalPreviewMode("sample")}
                >
                  <Eye className="size-4" aria-hidden="true" />
                  {isZh ? "预览报价单样例" : "Preview Sample Proposal"}
                </Button>
                <Button type="submit" disabled={isAnalyzing || brief.trim().length < 10}>
                  {isAnalyzing ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="size-4" aria-hidden="true" />
                  )}
                  {isAnalyzing
                    ? messages.ai.analyzingBtn
                    : hasByokKey
                      ? messages.ai.generateByokBtn
                      : messages.ai.generateBtn}
                </Button>
              </div>
            </div>

            {isAnalyzing ? (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-primary/25 bg-primary/[0.04] p-4"
              >
                <p className="mb-3 text-xs font-semibold tracking-wide text-primary uppercase">
                  {isZh ? "AI 结构化立项流水线处理中" : "AI Structured Extraction Pipeline"}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ANALYSIS_STAGES.map((stage, idx) => {
                    const done = idx < analysisStage;
                    const active = idx === analysisStage;
                    return (
                      <div
                        key={stage.id}
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors",
                          active
                            ? "border-primary/40 bg-background font-medium text-foreground"
                            : done
                              ? "border-emerald-500/30 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300"
                              : "border-transparent bg-muted/40 text-muted-foreground",
                        )}
                      >
                        {done ? (
                          <CheckCircle2
                            className="size-3.5 shrink-0 text-emerald-500"
                            aria-hidden="true"
                          />
                        ) : active ? (
                          <Loader2
                            className="size-3.5 shrink-0 animate-spin text-primary"
                            aria-hidden="true"
                          />
                        ) : (
                          <span className="size-3.5 shrink-0 rounded-full border border-muted-foreground/40" />
                        )}
                        <span>{isZh ? stage.zh : stage.en}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {draft && meta ? (
        <form onSubmit={handleCommit} className="space-y-6" aria-label="AI intake proposal review">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>
                  <h2>{messages.ai.step2Title}</h2>
                </CardTitle>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 font-medium",
                      meta.mode === "llm"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
                    )}
                  >
                    {meta.mode === "llm"
                      ? meta.keySource === "byok"
                        ? `${messages.ai.badgeLiveByok} · ${meta.model}`
                        : `${messages.ai.badgeLive} · ${meta.model}`
                      : `${messages.ai.badgeSandbox} · ${meta.model}`}
                  </span>
                  <span className="rounded-full border px-2 py-0.5 text-muted-foreground tabular-nums">
                    {meta.latencyMs}ms
                  </span>
                  {meta.usage ? (
                    <span className="rounded-full border px-2 py-0.5 text-muted-foreground tabular-nums">
                      {meta.usage.totalTokens} {messages.ai.tokensSuffix}
                    </span>
                  ) : null}
                </div>
              </div>
              <CardDescription>{draft.summary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 4 阶段解析校验完成条 */}
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {ANALYSIS_STAGES.map((stage) => (
                  <span
                    key={stage.id}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/8 px-2.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    {isZh ? stage.zh : stage.en}
                  </span>
                ))}
              </div>

              {meta.notice ? (
                <p className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  {meta.notice}
                </p>
              ) : null}

              {/* 原始需求对照与待确认清单：让用户在导出报价前一眼看清哪些来自客户、哪些是 AI 建议、哪些待确认 */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-lg border bg-muted/20 p-4">
                  <div className="mb-2 flex items-center justify-between gap-2 text-sm font-medium">
                    <span>{isZh ? "原始客户需求对照" : "Original Client Brief"}</span>
                    <span className="rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">
                      {isZh ? "客户原文" : "Source Input"}
                    </span>
                  </div>
                  <pre className="max-h-44 overflow-y-auto font-sans text-xs leading-5 whitespace-pre-wrap text-muted-foreground">
                    {analyzedBrief}
                  </pre>
                </div>

                <div
                  className={cn(
                    "rounded-lg border p-4",
                    draftReview && draftReview.pendingItems.length > 0
                      ? "border-amber-500/35 bg-amber-500/[0.05]"
                      : "border-emerald-500/30 bg-emerald-500/[0.04]",
                  )}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
                    <span className="flex items-center gap-1.5">
                      {draftReview && draftReview.pendingItems.length > 0 ? (
                        <AlertTriangle className="size-4 text-amber-600" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
                      )}
                      {isZh ? "导出前待确认项" : "Items to Confirm Before Exporting"}
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                        draftReview && draftReview.pendingItems.length > 0
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                      )}
                    >
                      {draftReview && draftReview.pendingItems.length > 0
                        ? isZh
                          ? `${draftReview.pendingItems.length} 项待确认`
                          : `${draftReview.pendingItems.length} to confirm`
                        : isZh
                          ? "关键信息齐备"
                          : "Ready to send"}
                    </span>
                  </div>

                  {draftReview && draftReview.pendingItems.length > 0 ? (
                    <ul className="space-y-2 text-xs">
                      {draftReview.pendingItems.map((item) => (
                        <li
                          key={item.id}
                          className="rounded-md border border-amber-500/20 bg-background/80 px-2.5 py-2"
                        >
                          <p className="font-medium text-foreground">
                            {isZh ? item.labelZh : item.labelEn}
                          </p>
                          <p className="mt-0.5 text-muted-foreground">
                            {isZh ? item.detailZh : item.detailEn}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs leading-5 text-muted-foreground">
                      {isZh
                        ? "预算、排期、交付范围与客户联系方式均已齐备，可以直接预览并发送报价单。"
                        : "Budget, target timeline, delivery scope, and client contact are all filled in and ready for export."}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-2.5 text-[11px] text-muted-foreground">
                    <span>{isZh ? "来源标识：" : "Source legend:"}</span>
                    <DraftSourceBadge source="client_brief" isZh={isZh} />
                    <DraftSourceBadge source="ai_suggested" isZh={isZh} />
                    <DraftSourceBadge source="pending_confirmation" isZh={isZh} />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                    <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
                    {messages.ai.assumptionsTitle}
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
                      <li>{messages.ai.noAssumptions}</li>
                    )}
                  </ul>
                </div>

                <div className="rounded-lg border p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                    <AlertTriangle className="size-4 text-amber-600" aria-hidden="true" />
                    {messages.ai.risksTitle}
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
                      <li>{messages.ai.noRisks}</li>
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
                  <h3>{messages.ai.clientProfileTitle}</h3>
                </CardTitle>
                <CardDescription>
                  {mode === "workspace" && existingClients.length > 0
                    ? messages.ai.clientProfileDescWorkspace
                    : messages.ai.clientProfileDescDemo}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {mode === "workspace" && existingClients.length > 0 ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="ai-existing-client">{messages.ai.clientTargetLabel}</Label>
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
                      <option value="">{messages.ai.createNewClientOption}</option>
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
                        <Label htmlFor="ai-client-name">{messages.ai.clientName}</Label>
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
                        <Label htmlFor="ai-client-company">{messages.ai.company}</Label>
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
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="ai-client-email">{messages.ai.email}</Label>
                          {draftReview ? (
                            <DraftSourceBadge source={draftReview.sources.contact} isZh={isZh} />
                          ) : null}
                        </div>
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
                        <Label htmlFor="ai-client-phone">{messages.ai.phone}</Label>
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
                    {messages.ai.existingClientLinkedNotice}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  <h3>{messages.ai.projectScopeTitle}</h3>
                </CardTitle>
                <CardDescription>{messages.ai.projectScopeDesc}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ai-project-name">{messages.ai.projectName}</Label>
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
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="ai-project-value">{messages.ai.estimatedValue}</Label>
                      {draftReview ? (
                        <DraftSourceBadge source={draftReview.sources.budget} isZh={isZh} />
                      ) : null}
                    </div>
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
                    <Label htmlFor="ai-project-status">{messages.ai.initialStatus}</Label>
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
                          {messages.projectStatus[status]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ai-project-start">{messages.ai.startDate}</Label>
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
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="ai-project-due">{messages.ai.dueDate}</Label>
                      {draftReview ? (
                        <DraftSourceBadge source={draftReview.sources.timeline} isZh={isZh} />
                      ) : null}
                    </div>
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
                    <h3>
                      {messages.ai.deliverableTasksTitle} ({draft.tasks.length})
                    </h3>
                  </CardTitle>
                  <CardDescription>{messages.ai.deliverableTasksDesc}</CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddTask}
                  disabled={draft.tasks.length >= AI_PROPOSAL_MAX_TASKS}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  {messages.ai.addTask}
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
                    <Label htmlFor={`ai-task-title-${index}`}>
                      {messages.ai.taskPrefix} {index + 1}
                    </Label>
                    <Input
                      id={`ai-task-title-${index}`}
                      value={task.title}
                      onChange={(event) =>
                        handleUpdateTask(task.key, { title: event.target.value })
                      }
                      placeholder={messages.ai.taskTitlePlaceholder}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`ai-task-priority-${index}`}>{messages.ai.priorityLabel}</Label>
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
                          {messages.taskPriority[priority]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`ai-task-due-${index}`}>{messages.ai.dueDate}</Label>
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

          {/* 可编辑报价单商业条款：付款比例、报价有效期与交付范围边界 */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>
                    <h3>{isZh ? "报价单条款与付款节点" : "Commercial Proposal Terms"}</h3>
                  </CardTitle>
                  <CardDescription>
                    {isZh
                      ? "调整付款比例、报价有效期与交付范围，导出 Markdown 或打印 PDF 时会实时同步。"
                      : "Customize payment split, quote validity, and delivery boundaries before exporting or printing."}
                  </CardDescription>
                </div>
                {draftReview ? (
                  <DraftSourceBadge source={draftReview.sources.scope} isZh={isZh} />
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>{isZh ? "付款比例预设" : "Payment split presets"}</Label>
                  <span
                    className={cn(
                      "text-xs font-medium tabular-nums",
                      paymentSplitCheck.valid
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-destructive",
                    )}
                  >
                    {isZh
                      ? `当前合计：${paymentSplitCheck.total}%${paymentSplitCheck.valid ? "" : "（需等于 100%）"}`
                      : `Total: ${paymentSplitCheck.total}%${paymentSplitCheck.valid ? "" : " (must equal 100%)"}`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PAYMENT_SPLIT_PRESETS.map((preset) => {
                    const isActive =
                      draft.paymentSplit.kickoffPct === preset.split.kickoffPct &&
                      draft.paymentSplit.midpointPct === preset.split.midpointPct &&
                      draft.paymentSplit.launchPct === preset.split.launchPct;
                    return (
                      <Button
                        key={preset.id}
                        type="button"
                        size="sm"
                        variant={isActive ? "default" : "outline"}
                        onClick={() =>
                          setDraft((current) =>
                            current ? { ...current, paymentSplit: { ...preset.split } } : current,
                          )
                        }
                      >
                        {isZh ? preset.labelZh : preset.labelEn}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ai-split-kickoff">{isZh ? "启动款 (%)" : "Kickoff (%)"}</Label>
                  <Input
                    id="ai-split-kickoff"
                    type="number"
                    min={0}
                    max={100}
                    value={draft.paymentSplit.kickoffPct}
                    onChange={(event) =>
                      setDraft((current) =>
                        current
                          ? {
                              ...current,
                              paymentSplit: {
                                ...current.paymentSplit,
                                kickoffPct: Number(event.target.value) || 0,
                              },
                            }
                          : current,
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ai-split-midpoint">
                    {isZh ? "中期验收款 (%)" : "Midpoint (%)"}
                  </Label>
                  <Input
                    id="ai-split-midpoint"
                    type="number"
                    min={0}
                    max={100}
                    value={draft.paymentSplit.midpointPct}
                    onChange={(event) =>
                      setDraft((current) =>
                        current
                          ? {
                              ...current,
                              paymentSplit: {
                                ...current.paymentSplit,
                                midpointPct: Number(event.target.value) || 0,
                              },
                            }
                          : current,
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ai-split-launch">{isZh ? "交付尾款 (%)" : "Launch (%)"}</Label>
                  <Input
                    id="ai-split-launch"
                    type="number"
                    min={0}
                    max={100}
                    value={draft.paymentSplit.launchPct}
                    onChange={(event) =>
                      setDraft((current) =>
                        current
                          ? {
                              ...current,
                              paymentSplit: {
                                ...current.paymentSplit,
                                launchPct: Number(event.target.value) || 0,
                              },
                            }
                          : current,
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ai-quote-valid-until">
                    {isZh ? "报价有效期至" : "Quote Valid Until"}
                  </Label>
                  <Input
                    id="ai-quote-valid-until"
                    type="date"
                    value={draft.validUntil}
                    onChange={(event) =>
                      setDraft((current) =>
                        current ? { ...current, validUntil: event.target.value } : current,
                      )
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ai-scope-notes">
                  {isZh
                    ? "交付范围与边界说明（将写入报价单）"
                    : "Delivery Scope & Boundaries (included in proposal)"}
                </Label>
                <Textarea
                  id="ai-scope-notes"
                  rows={3}
                  value={draft.scopeNotes}
                  onChange={(event) =>
                    setDraft((current) =>
                      current ? { ...current, scopeNotes: event.target.value } : current,
                    )
                  }
                  placeholder={
                    isZh
                      ? "明确本次包含的模块、修改轮次以及不包含的第三方费用或额外需求..."
                      : "Clarify what is included, revision rounds, and any explicit exclusions..."
                  }
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/25 p-4">
            {/* 商业闭环：一键生成/导出客户报价提案（SOW / Proposal） */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setProposalPreviewMode("draft");
                  onProposalExported?.();
                }}
              >
                <FileText className="size-4" aria-hidden="true" />
                {isZh ? "预览报价单 / PDF" : "Preview Proposal / PDF"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyProposalMarkdown()}
              >
                {copiedProposal ? (
                  <Check className="size-4 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="size-4" aria-hidden="true" />
                )}
                {copiedProposal
                  ? isZh
                    ? "已复制 Markdown"
                    : "Copied Markdown"
                  : isZh
                    ? "复制报价 Markdown"
                    : "Copy Markdown"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleDownloadProposalMarkdown()}
              >
                <Download className="size-4" aria-hidden="true" />
                {isZh ? "下载 .md" : "Download .md"}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDraft(null);
                  setMeta(null);
                  setErrorMessage(null);
                  setProposalPreviewMode(null);
                }}
              >
                {messages.ai.discardDraft}
              </Button>
              <Button type="submit" disabled={isCommitting}>
                {isCommitting
                  ? messages.ai.creatingBtn
                  : mode === "demo"
                    ? messages.ai.approveDemoBtn
                    : messages.ai.approveWorkspaceBtn}
              </Button>
            </div>
          </div>

          {mode === "demo" ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/25 bg-primary/[0.04] p-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold">
                  {isZh
                    ? "想把这套「需求 → 复核 → 报价单」流程接入你的团队业务？"
                    : "Want this brief-to-proposal workflow tailored to your business?"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isZh
                    ? "支持按你的报价模板、审批流、飞书/企微/Notion 或现有 CRM 定制开发，1–2 周交付可用版本。"
                    : "I build custom AI intake, quoting, and internal workflow tools integrated with your stack."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={PERSONAL_WEBSITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ size: "sm" })}
                >
                  {isZh ? "用我的流程定制" : "Customize for My Workflow"}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
                <a
                  href={UPWORK_PROFILE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {isZh ? "Upwork 沟通" : "Hire on Upwork"}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          ) : null}
        </form>
      ) : null}

      {/* 正式商业报价单（Statement of Work & Proposal）预览与打印模态框 */}
      {activePreviewInput && proposalPreviewMode ? (
        <ProposalPreviewModal
          proposal={activePreviewInput}
          isSample={proposalPreviewMode === "sample"}
          showCustomizeCta={mode === "demo"}
          isZh={isZh}
          copied={copiedProposal}
          onCopy={() => void handleCopyProposalMarkdown(activePreviewInput)}
          onDownload={() => handleDownloadProposalMarkdown(activePreviewInput)}
          onClose={() => setProposalPreviewMode(null)}
        />
      ) : null}
    </div>
  );
}

function DraftSourceBadge({ source, isZh }: { source: DraftFieldSource; isZh: boolean }) {
  if (source === "client_brief") {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
        {isZh ? "来自客户需求" : "From Brief"}
      </span>
    );
  }
  if (source === "ai_suggested") {
    return (
      <span className="inline-flex items-center rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
        {isZh ? "AI 建议" : "AI Suggested"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
      {isZh ? "待确认" : "To Confirm"}
    </span>
  );
}

function ProposalPreviewModal({
  proposal,
  isSample,
  showCustomizeCta,
  isZh,
  copied,
  onCopy,
  onDownload,
  onClose,
}: {
  proposal: ProposalExportInput;
  isSample: boolean;
  showCustomizeCta: boolean;
  isZh: boolean;
  copied: boolean;
  onCopy: () => void;
  onDownload: () => void;
  onClose: () => void;
}) {
  const budget =
    typeof proposal.project.value === "number"
      ? proposal.project.value
      : Number(String(proposal.project.value).replaceAll(",", "").trim()) || 0;
  const split = normalizePaymentSplit(proposal.paymentSplit);
  const milestones = computePaymentMilestones(budget, split);
  const splitLabel =
    split.midpointPct > 0
      ? `${split.kickoffPct}% / ${split.midpointPct}% / ${split.launchPct}%`
      : `${split.kickoffPct}% / ${split.launchPct}%`;

  const paymentItems = [
    ...(split.kickoffPct > 0
      ? [
          {
            id: "kickoff",
            label: isZh
              ? `启动款 (${split.kickoffPct}%)`
              : `Kickoff Deposit (${split.kickoffPct}%)`,
            amount: milestones.kickoff,
          },
        ]
      : []),
    ...(split.midpointPct > 0
      ? [
          {
            id: "midpoint",
            label: isZh
              ? `中期验收款 (${split.midpointPct}%)`
              : `Midpoint Review (${split.midpointPct}%)`,
            amount: milestones.midpoint,
          },
        ]
      : []),
    ...(split.launchPct > 0
      ? [
          {
            id: "launch",
            label: isZh
              ? `上线交付尾款 (${split.launchPct}%)`
              : `Final Launch (${split.launchPct}%)`,
            amount: milestones.launch,
          },
        ]
      : []),
  ];

  const pendingConfirmations = (proposal.pendingConfirmations ?? []).filter(
    (item) => item.trim().length > 0,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isZh ? "客户商业报价单预览" : "Client Commercial Proposal Preview"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-5 py-3.5 print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold">
              {isSample
                ? isZh
                  ? "可发送报价单样例预览（SOW）"
                  : "Sample Client Proposal Preview (SOW)"
                : isZh
                  ? "商业报价提案预览（SOW）"
                  : "Client Proposal & SOW Preview"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onCopy}>
              {copied ? (
                <Check className="size-3.5 text-emerald-600" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copied ? (isZh ? "已复制" : "Copied") : isZh ? "复制 MD" : "Copy MD"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onDownload}>
              <Download className="size-3.5" />
              .md
            </Button>
            <Button type="button" size="sm" onClick={() => window.print()}>
              <Printer className="size-3.5" />
              {isZh ? "打印 / 另存为 PDF" : "Print / Save PDF"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              aria-label={isZh ? "关闭报价单预览" : "Close proposal preview"}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        <div className="space-y-6 overflow-y-auto p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                {isZh ? "项目方案与商业报价单" : "Statement of Work & Commercial Proposal"}
              </p>
              <h3 className="text-2xl font-bold tracking-tight">
                {proposal.project.name || (isZh ? "未命名项目" : "Untitled Engagement")}
              </h3>
              <p className="text-sm text-muted-foreground">{proposal.summary}</p>
            </div>
            <div className="rounded-xl border bg-primary/[0.06] px-4 py-3 text-right">
              <p className="text-[11px] font-medium text-muted-foreground">
                {isZh ? "预计总报价" : "Estimated Investment"}
              </p>
              <p className="text-2xl font-bold text-primary tabular-nums">
                {formatProjectValue(budget)}
              </p>
              {proposal.validUntil ? (
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                  <CalendarClock className="size-3" aria-hidden="true" />
                  {isZh
                    ? `报价有效期至 ${proposal.validUntil}`
                    : `Valid until ${proposal.validUntil}`}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="rounded-lg border p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                {isZh ? "客户方信息" : "Prepared For"}
              </p>
              <p className="mt-1 font-semibold">
                {proposal.client.name || "—"}
                {proposal.client.company ? ` · ${proposal.client.company}` : ""}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {[proposal.client.email, proposal.client.phone].filter(Boolean).join(" · ") || "—"}
              </p>
            </div>
            <div className="rounded-lg border p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                {isZh ? "预计交付周期" : "Target Delivery Window"}
              </p>
              <p className="mt-1 font-semibold tabular-nums">
                {proposal.project.startDate || "TBD"} &rarr; {proposal.project.dueDate || "TBD"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isZh
                  ? `共 ${proposal.tasks.length} 项核心交付任务`
                  : `${proposal.tasks.length} scoped deliverable milestones`}
              </p>
            </div>
          </div>

          {proposal.scopeNotes?.trim() ? (
            <div className="space-y-1.5 rounded-lg border bg-muted/20 p-4">
              <h4 className="text-sm font-semibold">
                {isZh ? "交付范围与边界说明" : "Delivery Scope & Boundaries"}
              </h4>
              <p className="text-xs leading-6 whitespace-pre-wrap text-muted-foreground">
                {proposal.scopeNotes.trim()}
              </p>
            </div>
          ) : null}

          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold">
              {isZh ? "交付清单与排期" : "Scoped Deliverables & Timeline"}
            </h4>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">#</th>
                    <th className="px-3 py-2 font-medium">{isZh ? "交付内容" : "Deliverable"}</th>
                    <th className="px-3 py-2 font-medium">{isZh ? "优先级" : "Priority"}</th>
                    <th className="px-3 py-2 text-right font-medium">
                      {isZh ? "预计完成" : "Target Date"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {proposal.tasks.map((task, idx) => (
                    <tr key={`${task.title}-${idx}`}>
                      <td className="px-3 py-2 text-muted-foreground tabular-nums">{idx + 1}</td>
                      <td className="px-3 py-2 font-medium">{task.title}</td>
                      <td className="px-3 py-2 capitalize">{task.priority}</td>
                      <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                        {task.dueDate || "TBD"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold">
              {isZh
                ? `建议付款里程碑（${splitLabel}）`
                : `Suggested Payment Schedule (${splitLabel})`}
            </h4>
            <div
              className={cn(
                "grid gap-3",
                paymentItems.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3",
              )}
            >
              {paymentItems.map((item, idx) => (
                <div key={item.id} className="rounded-lg border p-3">
                  <p className="text-[11px] text-muted-foreground">
                    {idx + 1}. {item.label}
                  </p>
                  <p className="mt-1 text-base font-semibold tabular-nums">
                    {formatProjectValue(item.amount)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {pendingConfirmations.length > 0 ? (
            <div className="rounded-lg border border-amber-500/35 bg-amber-500/[0.06] p-3.5 text-xs">
              <p className="font-semibold text-amber-800 dark:text-amber-300">
                {isZh ? "签约前待确认项" : "Open Items to Confirm Before Sign-Off"}
              </p>
              <ul className="mt-1.5 space-y-1 text-muted-foreground">
                {pendingConfirmations.map((item, i) => (
                  <li key={i}>&#9744; {item}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid gap-4 text-xs sm:grid-cols-2">
            <div className="rounded-lg border p-3.5">
              <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                {isZh ? "范围假设" : "Scope Assumptions"}
              </p>
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {proposal.assumptions.length > 0 ? (
                  proposal.assumptions.map((item, i) => <li key={i}>&bull; {item}</li>)
                ) : (
                  <li>
                    &bull;{" "}
                    {isZh ? "按以上交付清单范围执行。" : "Scoped strictly to deliverables above."}
                  </li>
                )}
              </ul>
            </div>
            <div className="rounded-lg border p-3.5">
              <p className="font-semibold text-amber-700 dark:text-amber-300">
                {isZh ? "商业与交付风险提示" : "Commercial & Delivery Risks"}
              </p>
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {proposal.risks.length > 0 ? (
                  proposal.risks.map((item, i) => <li key={i}>&bull; {item}</li>)
                ) : (
                  <li>
                    &bull; {isZh ? "暂未发现重大商业风险。" : "No major commercial risks detected."}
                  </li>
                )}
              </ul>
            </div>
          </div>

          {showCustomizeCta ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/[0.05] p-4 print:hidden">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold">
                  {isZh
                    ? "想要按你的报价格式与内部流程定制？"
                    : "Need this proposal workflow tailored to your team?"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isZh
                    ? "支持定制报价模板、AI 需求拆解与自动建项，直接联系沟通需求。"
                    : "Custom AI intake, proposal templates, and CRM automation built to your specs."}
                </p>
              </div>
              <a
                href={PERSONAL_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ size: "sm" })}
              >
                {isZh ? "用我的流程定制" : "Customize for My Workflow"}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
