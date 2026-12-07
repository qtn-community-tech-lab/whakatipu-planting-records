"use client";

import { toast } from "@/components/ui/toast";

export function notifySaveError(
  result: string | { error?: string; issues?: { message: string }[] } | void,
) {
  const message =
    typeof result === "string"
      ? result
      : (result?.error ?? result?.issues?.[0]?.message);
  if (message)
    toast.add({ type: "error", title: "Unable to save", description: message });
}
