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
  EMPTY_PROJECT_FORM_VALUES,
  INITIAL_PROJECT_FORM_STATE,
  type ProjectFormState,
  type ProjectFormValues,
} from "@/lib/projects/form-state";
import { PROJECT_DESCRIPTION_MAX_LENGTH, PROJECT_STATUSES } from "@/lib/validation/projects";
import { cn } from "@/lib/utils";

export type ProjectClientOption = {
  id: string;
  name: string;
  company: string | null;
};

type ProjectFormProps = {
  action: (state: ProjectFormState, formData: FormData) => Promise<ProjectFormState>;
  clients: ProjectClientOption[];
  initialValues?: ProjectFormValues;
  projectId?: string;
  submitLabel: string;
  pendingLabel: string;
  cancelHref: string;
};

const SELECT_CLASS_NAME =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm";

/**
 * 项目创建与编辑共用表单组件。
 * 与 `ClientForm` 保持一致：`noValidate` 将校验文案统一交给服务端 Zod Schema。
 */
export function ProjectForm({
  action,
  clients,
  initialValues = EMPTY_PROJECT_FORM_VALUES,
  projectId,
  submitLabel,
  pendingLabel,
  cancelHref,
}: ProjectFormProps) {
  const [state, formAction, isPending] = useActionState(action, {
    ...INITIAL_PROJECT_FORM_STATE,
    values: initialValues,
  });
  const { messages } = useLocale();

  const { fieldErrors } = state;
  const clientError = fieldErrors.clientId;
  const nameError = fieldErrors.name;
  const statusError = fieldErrors.status;
  const valueError = fieldErrors.value;
  const startDateError = fieldErrors.startDate;
  const dueDateError = fieldErrors.dueDate;
  const descriptionError = fieldErrors.description;

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {projectId ? <input type="hidden" name="projectId" value={projectId} /> : null}

      <FormAlert state={state} />

      <div className="space-y-2">
        <Label htmlFor="name">{messages.projects.formNameLabel}</Label>
        <Input
          key={`name-${state.values.name}`}
          id="name"
          name="name"
          type="text"
          autoComplete="off"
          required
          defaultValue={state.values.name}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? fieldErrorId("name") : undefined}
        />
        <FieldError id={fieldErrorId("name")} messages={nameError} />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="clientId">{messages.projects.formClientLabel}</Label>
          <select
            key={`clientId-${state.values.clientId}`}
            id="clientId"
            name="clientId"
            required
            defaultValue={state.values.clientId}
            className={SELECT_CLASS_NAME}
            aria-invalid={clientError ? true : undefined}
            aria-describedby={clientError ? fieldErrorId("clientId") : undefined}
          >
            <option value="">{messages.projects.formSelectClientOption}</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.company ? `${client.name} (${client.company})` : client.name}
              </option>
            ))}
          </select>
          <FieldError id={fieldErrorId("clientId")} messages={clientError} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="status">{messages.projects.formStatusLabel}</Label>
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
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {messages.projectStatus[status]}
              </option>
            ))}
          </select>
          <FieldError id={fieldErrorId("status")} messages={statusError} />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="value">{messages.projects.formValueLabel}</Label>
          <Input
            key={`value-${state.values.value}`}
            id="value"
            name="value"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={state.values.value}
            aria-invalid={valueError ? true : undefined}
            aria-describedby={valueError ? fieldErrorId("value") : undefined}
          />
          <FieldError id={fieldErrorId("value")} messages={valueError} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="startDate">{messages.projects.formStartDateLabel}</Label>
          <Input
            key={`startDate-${state.values.startDate}`}
            id="startDate"
            name="startDate"
            type="date"
            defaultValue={state.values.startDate}
            aria-invalid={startDateError ? true : undefined}
            aria-describedby={startDateError ? fieldErrorId("startDate") : undefined}
          />
          <FieldError id={fieldErrorId("startDate")} messages={startDateError} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="dueDate">{messages.projects.formDueDateLabel}</Label>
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
        <Label htmlFor="description">{messages.projects.formDescLabel}</Label>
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
          {messages.projects.formDescHintPrefix} {PROJECT_DESCRIPTION_MAX_LENGTH}{" "}
          {messages.projects.formDescHintSuffix}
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
