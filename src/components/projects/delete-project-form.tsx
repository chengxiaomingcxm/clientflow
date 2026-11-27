"use client";

import { useActionState, useState } from "react";

import { FormAlert } from "@/components/forms/form-feedback";
import { Button } from "@/components/ui/button";
import { deleteProjectAction } from "@/lib/projects/actions";
import { INITIAL_PROJECT_FORM_STATE } from "@/lib/projects/form-state";

/** 带二次确认的项目删除表单（POST Server Action）。 */
export function DeleteProjectForm({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const [state, formAction, isPending] = useActionState(
    deleteProjectAction,
    INITIAL_PROJECT_FORM_STATE,
  );
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="projectId" value={projectId} />

      <FormAlert state={state} />

      {isConfirming ? (
        <div className="space-y-3 rounded-lg border border-destructive/40 p-4">
          <p className="text-sm">
            Delete <span className="font-medium">{projectName}</span>? This removes the project and
            cannot be undone.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? "Deleting…" : `Yes, delete ${projectName}`}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setIsConfirming(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="destructive" onClick={() => setIsConfirming(true)}>
          Delete project
        </Button>
      )}
    </form>
  );
}
