"use client";

import { useActionState, useId, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { SiteSubmitResult } from "@/db/types";
import { useRouter } from "next/navigation";

export function DeactivateSite({
  name,
  onDeactivate,
}: {
  name: string;
  onDeactivate: () => Promise<SiteSubmitResult>;
}) {
  const [confirming, setConfirming] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const confirmationId = useId();
  const router = useRouter();

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        variant="secondary"
        aria-expanded={confirming}
        aria-controls={confirming ? confirmationId : undefined}
        onClick={() => setConfirming(true)}
      >
        Deactivate site
      </Button>
      {confirming && (
        <div id={confirmationId} className="w-full">
          <DeactivationConfirmation
            name={name}
            onDeactivate={async () => {
              const result = await onDeactivate();
              if (result.href) {
                toast.add({
                  type: "success",
                  title: "Site deactivated",
                  data: { destination: result.href },
                });
                router.push(result.href);
              } else {
                toast.add({
                  type: "error",
                  title: "Unable to deactivate site",
                  description:
                    result.error ??
                    result.issues?.[0]?.message ??
                    "Please try again.",
                });
              }
              return result;
            }}
            onCancel={() => {
              setConfirming(false);
              trigger.current?.focus();
            }}
          />
        </div>
      )}
    </>
  );
}

function DeactivationConfirmation({
  name,
  onDeactivate,
  onCancel,
}: {
  name: string;
  onDeactivate: () => Promise<SiteSubmitResult>;
  onCancel: () => void;
}) {
  const [, action, pending] = useActionState(onDeactivate, {});
  return (
    <form action={action} aria-label={`Deactivate ${name}`} aria-busy={pending}>
      <Alert role="region" aria-label="Confirm site deactivation">
        <AlertTitle className="line-clamp-none break-words">
          Deactivate {name}?
        </AlertTitle>
        <AlertDescription>
          <p>
            This site will be hidden from the active register and unavailable
            for new planting events. Its historical planting records, site
            identity and recorded quantities will remain unchanged. Planting
            totals will stay the same.
          </p>
          <p>Deactivated sites can be found in the Deactivated register.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Spinner data-icon="inline-start" />}
              {pending ? "Deactivating…" : "Confirm deactivation"}
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    </form>
  );
}
