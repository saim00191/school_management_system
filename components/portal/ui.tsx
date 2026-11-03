import type { LucideIcon } from "lucide-react";

export function Heading({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: string;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-sm font-medium text-teal-700">{eyebrow}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>
      {action && (
        <button className="rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800">
          {action}
        </button>
      )}
    </div>
  );
}
export function Badge({ text }: { text: string }) {
  const tone =
    text.includes("Approved") ||
    text === "Hired" ||
    text === "Present" ||
    text === "Ready"
      ? "bg-teal-50 text-teal-700 border-teal-200"
      : text.includes("Reject") || text === "Archived" || text === "Absent"
        ? "bg-rose-50 text-rose-700 border-rose-200"
        : text.includes("Pending") ||
            text === "Received" ||
            text === "Shortlisted"
          ? "bg-amber-50 text-amber-700 border-amber-200"
          : "bg-slate-50 text-slate-600 border-slate-200";
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${tone}`}
    >
      {text}
    </span>
  );
}
export function Metric({
  label,
  value,
  detail,
  icon: Icon,
  tone = "bg-teal-50 text-teal-700",
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className={`grid h-11 w-11 place-items-center rounded-xl ${tone}`}>
        <Icon size={20} />
      </div>
      <p className="mt-5 text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{detail}</p>
    </div>
  );
}
// Inside @/components/portal/ui (or wherever Panel is defined)
interface PanelProps {
  children: React.ReactNode;
  className?: string; // 👈 Add this line
}

export function Panel({ children, className = "" }: PanelProps) {
  return (
    <div className={`rounded-3xl bg-white p-6 shadow-sm border border-slate-200 ${className}`}>
      {children}
    </div>
  );
}
export function Table({
  headers,
  children,
}: {
  headers: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
            <tr>
              {headers.map((h) => (
                <th className="px-5 py-3 font-semibold" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">{children}</tbody>
        </table>
      </div>
    </div>
  );
}
