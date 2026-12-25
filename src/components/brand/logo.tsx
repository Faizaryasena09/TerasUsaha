import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/", compact = false }: { className?: string; href?: string | null; compact?: boolean }) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary shadow-sm">
        <svg viewBox="0 0 64 64" className="size-9" aria-hidden="true">
          <path d="M14 36 32 16l18 20v3H14z" fill="#fff" />
          <path d="M19 41h26v7H19z" fill="#E9A23B" />
          <path d="M27 48V37a5 5 0 0 1 10 0v11z" fill="#fff" />
          <circle cx="46" cy="19" r="5" fill="#E9A23B" />
        </svg>
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-lg font-extrabold tracking-tight text-ink">
            Teras<span className="text-primary">Usaha</span>
          </span>
          <span className="mt-1 text-[10px] font-medium tracking-wide text-muted">Tumbuh Bersama, Mulai dari Teras.</span>
        </span>
      ) : null}
    </span>
  );
  if (!href) return content;
  return (
    <Link href={href} className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
      {content}
    </Link>
  );
}
