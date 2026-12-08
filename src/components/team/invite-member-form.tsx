"use client";

import Link from "next/link";
import { useActionState } from "react";

import { FieldError, FormAlert, fieldErrorId } from "@/components/forms/form-feedback";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inviteMemberAction } from "@/lib/team/actions";
import { INITIAL_INVITE_FORM_STATE } from "@/lib/team/form-state";
import { ASSIGNABLE_ROLES } from "@/lib/validation/team";
import { cn } from "@/lib/utils";

const SELECT_CLASS_NAME =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm";

export function InviteMemberForm({
  seatLimitReached,
  seatLimitMessage,
}: {
  seatLimitReached: boolean;
  seatLimitMessage?: string;
}) {
  const [state, formAction, isPending] = useActionState(
    inviteMemberAction,
    INITIAL_INVITE_FORM_STATE,
  );
  const { locale, messages } = useLocale();

  const emailError = state.fieldErrors.email;
  const fullNameError = state.fieldErrors.fullName;
  const roleError = state.fieldErrors.role;

  if (seatLimitReached) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-dashed p-4">
        <p className="text-sm text-muted-foreground">
          {locale === "zh"
            ? messages.team.seatLimitFallback
            : (seatLimitMessage ?? messages.team.seatLimitFallback)}
        </p>
        <Link href="/billing" className={cn(buttonVariants({ size: "sm" }))}>
          {messages.team.upgradePlanBtn}
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormAlert state={state} />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="invite-email">{messages.team.emailLabel}</Label>
          <Input
            key={`email-${state.values.email}`}
            id="invite-email"
            name="email"
            type="email"
            placeholder={messages.team.emailPlaceholder}
            required
            defaultValue={state.values.email}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? fieldErrorId("email") : undefined}
          />
          <FieldError id={fieldErrorId("email")} messages={emailError} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="invite-name">{messages.team.nameOptionalLabel}</Label>
          <Input
            key={`fullName-${state.values.fullName}`}
            id="invite-name"
            name="fullName"
            type="text"
            placeholder={messages.team.namePlaceholder}
            defaultValue={state.values.fullName}
            aria-invalid={fullNameError ? true : undefined}
            aria-describedby={fullNameError ? fieldErrorId("fullName") : undefined}
          />
          <FieldError id={fieldErrorId("fullName")} messages={fullNameError} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="invite-role">{messages.team.roleLabel}</Label>
          <select
            key={`role-${state.values.role}`}
            id="invite-role"
            name="role"
            defaultValue={state.values.role}
            className={SELECT_CLASS_NAME}
            aria-invalid={roleError ? true : undefined}
            aria-describedby={roleError ? fieldErrorId("role") : undefined}
          >
            {ASSIGNABLE_ROLES.map((role) => (
              <option key={role} value={role}>
                {messages.teamRole[role]}
              </option>
            ))}
          </select>
          <FieldError id={fieldErrorId("role")} messages={roleError} />
        </div>
      </div>

      <Button type="submit" disabled={isPending}>
        {isPending ? messages.team.sendingInviteBtn : messages.team.inviteMemberBtn}
      </Button>
    </form>
  );
}
