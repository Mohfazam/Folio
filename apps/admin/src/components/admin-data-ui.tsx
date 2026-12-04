import type { ReactNode } from "react";
import Link from "next/link";

export function AdminPageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#ECEBE5] pb-4">
      <div>
        <h2 className="font-newsreader text-[30px] leading-tight tracking-[-0.6px] text-[#1B1C18]">
          {title}
        </h2>
        <p className="mt-1 max-w-3xl font-sans text-[13.5px] leading-5 text-[#747878]">
          {description}
        </p>
      </div>
      {action}
    </div>
  );
}

export function AdminMetricCard({
  label,
  value,
  detail,
  href,
}: {
  label: string;
  value: string;
  detail: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="block rounded-[10px] border border-[#ECEBE5] bg-white p-4 transition hover:border-[#DCD8CC] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6]"
    >
      <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#747878]">
        {label}
      </p>
      <p className="mt-2 font-newsreader text-[32px] leading-none tracking-[-0.5px] text-[#1B1C18]">
        {value}
      </p>
      <p className="mt-2 font-sans text-[12px] text-[#747878]">{detail}</p>
    </Link>
  );
}

export function AdminErrorNotice({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-[8px] border border-[#F0D8D4] bg-[#FFF8F7] px-4 py-3 font-sans text-[13px] text-[#A33A32]"
    >
      {message}
    </div>
  );
}

export function AdminLoadingNotice({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="animate-pulse rounded-[10px] border border-[#ECEBE5] bg-white p-5 font-sans text-[13px] text-[#747878]"
    >
      {label}
    </div>
  );
}

export function AdminEmptyNotice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[10px] border border-dashed border-[#DCDDD6] bg-white px-5 py-10 text-center font-sans text-[13px] text-[#747878]">
      {children}
    </div>
  );
}

export function AdminPagination({
  offset,
  limit,
  total,
  onPrevious,
  onNext,
}: {
  offset: number;
  limit: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const first = total === 0 ? 0 : offset + 1;
  const last = Math.min(offset + limit, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 font-sans text-[12px] text-[#747878]">
      <span>
        Showing {first}–{last} of {total.toLocaleString("en-IN")}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onPrevious}
          disabled={offset === 0}
          className="rounded-[6px] border border-[#DCDDD6] bg-white px-3 py-1.5 font-semibold text-[#1B1C18] hover:bg-[#F5F4ED] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={offset + limit >= total}
          className="rounded-[6px] border border-[#DCDDD6] bg-white px-3 py-1.5 font-semibold text-[#1B1C18] hover:bg-[#F5F4ED] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function formatAdminDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}
