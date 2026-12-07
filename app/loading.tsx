import { Spinner } from "@/components/ui/spinner";

export default function Loading() {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 py-16 text-sm text-body"
    >
      <Spinner aria-hidden="true" />
      <span>Loading page…</span>
    </div>
  );
}
