"use client";
import { useState } from "react";
import { Badge, Heading, Panel, Table } from "./ui";
export function FeaturePage({
  eyebrow,
  title,
  subtitle,
  action,
  columns,
  rows = [],
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: string;
  columns: string[];
  rows?: string[][];
}) {
  const [query, setQuery] = useState("");
  return (
    <div className="space-y-6">
      <Heading
        eyebrow={eyebrow}
        title={title}
        subtitle={subtitle}
        action={action}
      />
      <Panel>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search records..."
            className="h-10 w-full max-w-sm rounded-xl border border-slate-200 px-3 text-sm"
          />
          <Badge text={`${rows.length} records`} />
        </div>
        <Table headers={columns}>
          <>
            {rows
              .filter((row) =>
                row.join(" ").toLowerCase().includes(query.toLowerCase()),
              )
              .map((row, index) => (
                <tr key={index}>
                  {row.map((cell, i) => (
                    <td className="px-5 py-4" key={i}>
                      {i === row.length - 1 ? <Badge text={cell} /> : cell}
                    </td>
                  ))}
                </tr>
              ))}
          </>
        </Table>
      </Panel>
    </div>
  );
}
export function FormPage({
  eyebrow,
  title,
  subtitle,
  fields,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  fields: string[];
}) {
  const [saved, setSaved] = useState(false);
  return (
    <div className="space-y-6">
      <Heading eyebrow={eyebrow} title={title} subtitle={subtitle} />
      <Panel>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((field) => (
            <label className="text-sm font-semibold text-slate-700" key={field}>
              {field}
              <input
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal"
                defaultValue={field.includes("Date") ? "2026-10-07" : ""}
              />
            </label>
          ))}
        </div>
        <button
          onClick={() => setSaved(true)}
          className="mt-6 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white"
        >
          Save changes
        </button>
        {saved && (
          <p className="mt-3 text-sm font-semibold text-teal-700">
            Changes saved successfully.
          </p>
        )}
      </Panel>
    </div>
  );
}
