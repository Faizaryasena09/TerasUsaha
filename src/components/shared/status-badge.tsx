import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, TOPUP_STATUS_LABEL, TOPUP_STATUS_TONE, type OrderStatus, type TopupStatus } from "@/constants/status";
import { cn } from "@/lib/utils";

export function OrderStatusBadge({ status, className }: { status: string; className?: string }) {
  const key = status as OrderStatus;
  const label = ORDER_STATUS_LABEL[key] ?? status;
  const tone = ORDER_STATUS_TONE[key] ?? "bg-slate-100 text-slate-600 border-slate-200";
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-5", tone, className)}>
      {label}
    </span>
  );
}

export function TopupStatusBadge({ status, className }: { status: string; className?: string }) {
  const key = status as TopupStatus;
  const label = TOPUP_STATUS_LABEL[key] ?? status;
  const tone = TOPUP_STATUS_TONE[key] ?? "bg-slate-100 text-slate-600 border-slate-200";
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-5", tone, className)}>
      {label}
    </span>
  );
}
