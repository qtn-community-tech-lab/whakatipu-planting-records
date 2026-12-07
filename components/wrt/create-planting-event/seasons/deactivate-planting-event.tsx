"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import type { PlantingEventEditResult } from "@/db/types";

export function DeactivatePlantingEvent({
  name,
  onDeactivate,
  disabled,
  onPendingChange,
}: {
  name: string;
  onDeactivate: () => Promise<PlantingEventEditResult>;
  disabled?: boolean;
  onPendingChange?: (pending: boolean) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  function deactivate() {
    startTransition(async () => {
      onPendingChange?.(true);
      try {
        const result = await onDeactivate();
        if (result.href) {
          setOpen(false);
          toast.add({
            type: "success",
            title: "Planting event deactivated",
            data: { destination: result.href },
          });
          router.push(result.href);
        } else {
          toast.add({
            type: "error",
            title: "Unable to deactivate planting event",
            description:
              result.error ??
              result.issues?.[0]?.message ??
              "Please try again.",
          });
        }
      } catch (error) {
        unstable_rethrow(error);
        toast.add({
          type: "error",
          title: "Unable to deactivate planting event",
          description:
            "The planting event could not be deactivated. Please try again.",
        });
      } finally {
        onPendingChange?.(false);
      }
    });
  }
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="self-start"
        aria-label="Deactivate planting event"
        disabled={disabled || pending}
        onClick={() => setOpen(true)}
      >
        Deactivate
      </Button>
      <ConfirmDialog
        open={open}
        title={`Deactivate ${name}?`}
        pending={pending}
        confirmLabel={pending ? "Deactivating…" : "Deactivate planting event"}
        onConfirm={deactivate}
        onCancel={() => setOpen(false)}
      >
        <p>
          This event and its species quantities will be excluded from active
          history and actual totals. The saved record, quantities and notes will
          be retained.
        </p>
        <p>
          Unsaved corrections will not be saved. Contact support to reactivate a
          deactivated event.
        </p>
      </ConfirmDialog>
    </>
  );
}
