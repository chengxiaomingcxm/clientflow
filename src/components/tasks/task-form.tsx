"use client";

import Link from "next/link";
import { useActionState } from "react";

import { FieldError, FormAlert, fieldErrorId } from "@/components/forms/form-feedback";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  EMPTY_TASK_FORM_VALUES,
  INITIAL_TASK_FORM_STATE,
  type TaskFormState,
  type TaskFormValues,
} from "@/lib/tasks/form-state";
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@/lib/validation/tasks";
import { cn } from "@/lib/utils";

export type TaskProjectOption = {
  id: string;
  name: string;
  clientName: string | null;
};

type TaskFormProps = {
  action: (state: TaskFormState, formData: FormData) => Promise<TaskFormState>;
  projects: TaskProjectOption[];
  initialValues?: TaskFormValues;
  taskId?: string;
  submitLabel: string;
  pendingLabel: string;
  cancelHref: string;
};

const SELECT_CLASS_NAME =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm";

/** 任务创建与编辑共用表单组件。 */
export function TaskForm({
  action,
  projects,
  initialValues = EMPTY_TASK_FORM_VALUES,
  taskId,
  submitLabel,
  pendingLabel,
  cancelHref,
}: TaskFormProps) {
  const [state, formAction, isPending] = useActionState(action, {
    ...INITIAL_TASK_FORM_STATE,
    values: initialValues,
  });
  const { messages } = useLocale();

  const { fieldErrors } = state;
  const projectError = fieldErrors.projectId;
  const titleError = fieldErrors.title;
  const statusError = fieldErrors.status;
  const priorityError = fieldErrors.priority;
  const dueDateError = fieldErrors.dueDate;
  const descriptionError = fieldErrors.description;

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {taskId ? <input type="hidden" name="taskId" value={taskId} /> : null}

      <FormAlert state={state} />

      <div className="space-y-2">
        <Label htmlFor="title">{messages.tasks.formTitleLabel}</Label>
        <Input
          key={`title-${state.values.title}`}
          id="title"
          name="title"
          type="text"
          autoComplete="off"
          required
          defaultValue={state.values.title}
          aria-invalid={titleError ? true : undefined}
          aria-describedby={titleError ? fieldErrorId("title") : undefined}
        />
        <FieldError id={fieldErrorId("title")} messages={titleError} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="projectId">{messages.tasks.formProjectLabel}</Label>
        <select
          key={`projectId-${state.values.projectId}`}
          id="projectId"
          name="projectId"
          required
          defaultValue={state.values.projectId}
          className={SELECT_CLASS_NAME}
          aria-invalid={projectError ? true : undefined}
          aria-describedby={projectError ? fieldErrorId("projectId") : undefined}
        >
          <option value="">{messages.tasks.formSelectProjectOption}</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.clientName ? `${project.name} (${project.clientName})` : project.name}
            </option>
          ))}
        </select>
        <FieldError id={fieldErrorId("projectId")} messages={projectError} />
      </div>

      <div className="grid gap-6 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="status">{messages.tasks.formStatusLabel}</Label>
          <select
            key={`status-${state.values.status}`}
            id="status"
            name="status"
            required
            defaultValue={state.values.status}
            className={SELECT_CLASS_NAME}
            aria-invalid={statusError ? true : undefined}
            aria-describedby={statusError ? fieldErrorId("status") : undefined}
          >
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {messages.taskStatus[status]}
              </option>
            ))}
          </select>
          <FieldError id={fieldErrorId("status")} messages={statusError} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="priority">{messages.tasks.formPriorityLabel}</Label>
          <select
            key={`priority-${state.values.priority}`}
            id="priority"
            name="priority"
            required
            defaultValue={state.values.priority}
            className={SELECT_CLASS_NAME}
            aria-invalid={priorityError ? true : undefined}
            aria-describedby={priorityError ? fieldErrorId("priority") : undefined}
          >
            {TASK_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {messages.taskPriority[priority]}
              </option>
            ))}
          </select>
          <FieldError id={fieldErrorId("priority")} messages={priorityError} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="dueDate">{messages.tasks.formDueDateLabel}</Label>
          <Input
            key={`dueDate-${state.values.dueDate}`}
            id="dueDate"
            name="dueDate"
            type="date"
            defaultValue={state.values.dueDate}
            aria-invalid={dueDateError ? true : undefined}
            aria-describedby={dueDateError ? fieldErrorId("dueDate") : undefined}
          />
          <FieldError id={fieldErrorId("dueDate")} messages={dueDateError} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">{messages.tasks.formDescLabel}</Label>
        <Textarea
          key={`description-${state.values.description}`}
          id="description"
          name="description"
          rows={4}
          defaultValue={state.values.description}
          aria-invalid={descriptionError ? true : undefined}
          aria-describedby={
            [descriptionError ? fieldErrorId("description") : undefined, "description-hint"]
              .filter(Boolean)
              .join(" ") || undefined
          }
        />
        <p id="description-hint" className="text-sm text-muted-foreground">
          {messages.tasks.formDescHintPrefix} {TASK_DESCRIPTION_MAX_LENGTH}{" "}
          {messages.tasks.formDescHintSuffix}
        </p>
        <FieldError id={fieldErrorId("description")} messages={descriptionError} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? pendingLabel : submitLabel}
        </Button>

        <Link href={cancelHref} className={cn(buttonVariants({ variant: "outline" }))}>
          {messages.common.cancel}
        </Link>
      </div>
    </form>
  );
}
