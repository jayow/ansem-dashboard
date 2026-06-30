import { statusLabel, statusClasses } from "@/lib/enrich";
import type { HolderStatus } from "@/lib/types";

export default function StatusBadge({ status }: { status: HolderStatus }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${statusClasses(
        status,
      )}`}
    >
      {statusLabel(status)}
    </span>
  );
}
