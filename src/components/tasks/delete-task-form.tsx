"use client";

import { useActionState, useState } from "react";

import { FormAlert } from "@/components/forms/form-feedback";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { deleteTaskAction } from "@/lib/tasks/actions";
import { INITIAL_TASK_FORM_STATE } from "@/lib/tasks/form-state";

/** 带二次确认的任务删除表单。 */
export function DeleteTaskForm({ taskId, taskTitle }: { taskId: string; taskTitle: string }) {
  const [state, formAction, isPending] = useActionState(deleteTaskAction, INITIAL_TASK_FORM_STATE);
  const [isConfirming, setIsConfirming] = useState(false);
  const { messages } = useLocale();

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="taskId" value={taskId} />

      <FormAlert state={state} />

      {isConfirming ? (
        <div className="space-y-3 rounded-lg border border-destructive/40 p-4">
          <p className="text-sm">
            {messages.tasks.deleteConfirmPrefix}
            <span className="font-medium">{taskTitle}</span>
            {messages.tasks.deleteConfirmSuffix}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending
                ? messages.common.deleting
                : `${messages.tasks.deleteYesPrefix}${taskTitle}`}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setIsConfirming(false)}
            >
              {messages.common.cancel}
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="destructive" onClick={() => setIsConfirming(true)}>
          {messages.tasks.deleteBtn}
        </Button>
      )}
    </form>
  );
}
