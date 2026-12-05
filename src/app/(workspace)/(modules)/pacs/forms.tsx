"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { uploadImagesAction } from "./actions";

export function UploadForm({ radiologyStudyId }: { radiologyStudyId: string }) {
  const [state, action, pending] = useActionState(uploadImagesAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="radiologyStudyId" value={radiologyStudyId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Images
        <input
          className="text-sm"
          name="images"
          type="file"
          accept=".dcm,image/jpeg,image/png,.jpg,.jpeg,.png"
          multiple
          required
        />
      </label>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Storing…" : "Store images"}
        </Button>
      </div>
    </form>
  );
}
