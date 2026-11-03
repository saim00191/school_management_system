"use client";
import { useState } from "react";
import { Badge, Heading } from "@/components/portal/ui";
export default function LeavesPage() {
  const [items, setItems] = useState([
    {
      name: "Mariam Iqbal",
      type: "Sick",
      range: "08 Oct – 09 Oct",
      status: "Pending",
    },
    { name: "Usman Raza", type: "Casual", range: "12 Oct", status: "Pending" },
    {
      name: "Sana Ahmed",
      type: "Emergency",
      range: "06 Oct",
      status: "Approved",
    },
    {
      name: "Nadia Tariq",
      type: "Casual",
      range: "15 Oct – 17 Oct",
      status: "Pending",
    },
  ]);
  return (
    <div className="space-y-6">
      <Heading
        eyebrow="People operations"
        title="Staff leave requests"
        subtitle="Approve leave and keep upcoming attendance accurate."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => (
          <div
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            key={item.name}
          >
            <div className="flex justify-between">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-violet-100 font-bold text-violet-700">
                {item.name.slice(0, 2)}
              </div>
              <Badge text={item.status} />
            </div>
            <h2 className="mt-4 font-semibold">{item.name}</h2>
            <p className="mt-1 text-xs text-teal-700">{item.type} leave</p>
            <p className="mt-3 text-sm text-slate-600">{item.range}</p>
            {item.status === "Pending" && (
              <div className="mt-5 flex gap-2">
                <button
                  onClick={() =>
                    setItems(
                      items.map((x) =>
                        x.name === item.name ? { ...x, status: "Approved" } : x,
                      ),
                    )
                  }
                  className="flex-1 rounded-lg bg-teal-50 py-2 text-xs font-semibold text-teal-700"
                >
                  Approve
                </button>
                <button
                  onClick={() =>
                    setItems(
                      items.map((x) =>
                        x.name === item.name ? { ...x, status: "Rejected" } : x,
                      ),
                    )
                  }
                  className="flex-1 rounded-lg bg-rose-50 py-2 text-xs font-semibold text-rose-700"
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
