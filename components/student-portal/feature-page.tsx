"use client";
import { useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Plus,
  Send,
  Upload,
} from "lucide-react";
import { assignments, invoices, notices, subjects, tickets } from "./data";
import { Card, PageHeader, Pill } from "./shell";

export function FeaturePage({ type }: { type: string }) {
  const [message, setMessage] = useState("");
  const notify = (value: string) => {
    setMessage(value);
    window.setTimeout(() => setMessage(""), 2000);
  };
  const action = (label: string) => (
    <button
      onClick={() => notify(label)}
      className="rounded-xl bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white"
    >
      {label}
    </button>
  );
  if (type === "profile")
    return (
      <>
        <PageHeader
          title="Profile & settings"
          description="Keep your student information up to date."
        />
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <h2 className="font-bold">Personal information</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                ["Full name", "Ayesha Khan"],
                ["Date of birth", "14 March 2010"],
                ["Blood group", "O+"],
                ["Gender", "Female"],
                ["Address", "House 18, Gulberg III, Lahore"],
                ["Emergency contact", "+92 300 1234567"],
              ].map(([label, value]) => (
                <label key={label} className="text-sm text-slate-500">
                  {label}
                  <input
                    defaultValue={value}
                    className="mt-2 w-full rounded-xl border border-[#e2e8f0] bg-slate-50 px-3 py-2.5 text-sm"
                  />
                </label>
              ))}
            </div>
          </Card>
          <Card>
            <h2 className="font-bold">Security & notification settings</h2>
            <div className="mt-5 space-y-3">
              {[
                "SMS alerts",
                "Email notifications",
                "Assignment reminders",
              ].map((label) => (
                <label
                  key={label}
                  className="flex items-center justify-between rounded-xl bg-slate-50 p-4 text-sm"
                >
                  {label}
                  <input
                    type="checkbox"
                    defaultChecked
                    className="size-4 accent-[#0f766e]"
                  />
                </label>
              ))}
            </div>
            <div className="mt-5">{action("Save changes")}</div>
          </Card>
        </div>
      </>
    );
  if (type === "timetable")
    return (
      <>
        <PageHeader
          title="Timetable"
          description="Your weekly learning rhythm, rooms, and teachers at a glance."
          action={
            <button
              onClick={() => window.print()}
              className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold"
            >
              <Download size={16} className="mr-2 inline" />
              Print / export
            </button>
          }
        />
        <Card>
          <div className="grid min-w-[850px] grid-cols-6 gap-3 overflow-x-auto">
            {[
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
              "Saturday",
            ].map((day, index) => (
              <div key={day}>
                <div className="mb-3 rounded-xl bg-[#f0fdfa] p-3 text-center text-sm font-bold text-[#0f766e]">
                  {day}
                </div>
                {["Mathematics", "Physics", "English"].map((subject, row) => (
                  <div
                    key={subject}
                    className="mb-3 rounded-xl border border-[#e2e8f0] p-3"
                  >
                    <p className="text-[11px] text-slate-400">{`${8 + row}:00 - ${8 + row}:45`}</p>
                    <b className="mt-2 block text-sm">{subject}</b>
                    <p className="mt-1 text-xs text-slate-500">
                      {["Mr. Hamza", "Ms. Sana", "Ms. Hira"][(index + row) % 3]}{" "}
                      · Room {index + 1}
                    </p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>
      </>
    );
  if (type === "attendance")
    return (
      <>
        <PageHeader
          title="Attendance"
          description="Track your presence, approved leaves, and monthly record."
          action={action("Apply for leave")}
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            ["School days", "182"],
            ["Present", "171"],
            ["Leaves approved", "04"],
            ["Absents", "07"],
            ["Overall", "94.2%"],
          ].map(([label, value]) => (
            <Card key={label}>
              <p className="text-sm text-slate-500">{label}</p>
              <b className="mt-2 block text-2xl text-[#0f766e]">{value}</b>
            </Card>
          ))}
        </div>
        <Card className="mt-5">
          <h2 className="font-bold">October 2026</h2>
          <p className="mt-1 text-sm text-slate-500">
            Click a date to view arrival details.
          </p>
          <div className="mt-5 grid grid-cols-7 gap-2 text-center text-xs text-slate-400">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <b key={day}>{day}</b>
            ))}
            {Array.from({ length: 31 }, (_, day) => (
              <button
                key={day}
                onClick={() =>
                  notify(`${day + 1} October · Present · Arrived 7:52 AM`)
                }
                className={`rounded-xl p-3 text-sm font-semibold ${[3, 11, 22].includes(day) ? "bg-rose-50 text-rose-600" : [7, 18].includes(day) ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}
              >
                {day + 1}
              </button>
            ))}
          </div>
        </Card>
      </>
    );
  if (type === "academics")
    return (
      <>
        <PageHeader
          title="Academics & coursework"
          description="Explore subjects, syllabus progress, and learning resources."
        />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {subjects.map((subject, index) => (
            <Card key={subject}>
              <p className="text-xs font-semibold text-[#0f766e]">
                SUB-{401 + index}
              </p>
              <h2 className="mt-1 text-lg font-bold">{subject}</h2>
              <p className="mt-4 text-sm text-slate-500">
                Assigned teacher:{" "}
                {
                  [
                    "Mr. Hamza",
                    "Ms. Sana",
                    "Ms. Hira",
                    "Mr. Ali",
                    "Mr. Bilal",
                    "Ms. Amina",
                  ][index]
                }
              </p>
              <div className="mt-5 flex justify-between text-xs">
                <span>Syllabus completion</span>
                <b>{[82, 68, 91, 57, 74, 88][index]}%</b>
              </div>
              <div className="mt-2 h-2 rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#0f766e]"
                  style={{ width: `${[82, 68, 91, 57, 74, 88][index]}%` }}
                />
              </div>
              <button
                onClick={() => notify("Resource download started")}
                className="mt-5 text-sm font-semibold text-[#0f766e]"
              >
                <Download size={15} className="mr-1 inline" />
                Download notes PDF
              </button>
            </Card>
          ))}
        </div>
      </>
    );
  if (type === "assignments")
    return (
      <List
        title="Assignments & homework"
        description="Stay ahead of deadlines and review teacher feedback."
        items={assignments.map((item) => ({
          title: item.title,
          meta: `${item.subject} · ${item.teacher}`,
          detail: `Due ${item.due} · ${item.marks} marks`,
          status: item.status,
        }))}
        onAction={() => notify("Submission panel opened")}
      />
    );
  if (type === "examinations")
    return (
      <>
        <PageHeader
          title="Examinations & results"
          description="Review your date sheet, past performance, and official records."
          action={action("Download admit card")}
        />
        <Card>
          <h2 className="font-bold">Mid-term 2026 result</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Overall percentage</p>
              <b className="text-2xl">88%</b>
            </div>
            <div>
              <p className="text-xs text-slate-500">CGPA</p>
              <b className="text-2xl">3.85</b>
            </div>
            <div>
              <p className="text-xs text-slate-500">Class position</p>
              <b className="text-2xl">06</b>
            </div>
          </div>
        </Card>
        <Card className="mt-5">
          <h2 className="font-bold">Upcoming date sheet</h2>
          <div className="mt-4 space-y-3">
            {subjects.slice(0, 4).map((subject, index) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 text-sm"
                key={subject}
              >
                <b>{subject}</b>
                <span>
                  Oct {18 + index}, 2026 · 9:00 AM · Hall {index + 1}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </>
    );
  if (type === "fees")
    return (
      <>
        <PageHeader
          title="Fees & invoices"
          description="Manage tuition invoices and payment history securely."
          action={action("Pay outstanding")}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <p className="text-sm text-slate-500">Outstanding balance</p>
            <b className="mt-2 block text-2xl text-rose-600">PKR 37,500</b>
          </Card>
          <Card>
            <p className="text-sm text-slate-500">Next due date</p>
            <b className="mt-2 block text-2xl text-amber-600">Oct 12</b>
          </Card>
          <Card>
            <p className="text-sm text-slate-500">Paid this year</p>
            <b className="mt-2 block text-2xl text-[#0f766e]">PKR 148,000</b>
          </Card>
        </div>
        <Card className="mt-5">
          <h2 className="font-bold">Invoices & challans</h2>
          <div className="mt-4 space-y-3">
            {invoices.map((invoice) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 py-4"
                key={invoice.id}
              >
                <div>
                  <b>{invoice.title}</b>
                  <p className="text-xs text-slate-400">
                    {invoice.id} · Due {invoice.due}
                  </p>
                </div>
                <span>{invoice.amount}</span>
                <Pill
                  tone={
                    invoice.status === "Paid"
                      ? "green"
                      : invoice.status === "Overdue"
                        ? "rose"
                        : "amber"
                  }
                >
                  {invoice.status}
                </Pill>
                <button
                  onClick={() => notify("Voucher download started")}
                  className="text-xs font-semibold text-[#0f766e]"
                >
                  Download
                </button>
              </div>
            ))}
          </div>
        </Card>
      </>
    );
  if (type === "notices")
    return (
      <>
        <PageHeader
          title="Notice board"
          description="School circulars, events, and important academic updates."
        />
        <div className="grid gap-5 lg:grid-cols-3">
          {notices.map((notice) => (
            <Card key={notice.title}>
              <Pill tone={notice.priority === "Urgent" ? "rose" : "amber"}>
                {notice.priority}
              </Pill>
              <span className="float-right text-xs text-slate-400">
                {notice.date}
              </span>
              <h2 className="mt-5 font-bold">{notice.title}</h2>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                {notice.text}
              </p>
              <button
                onClick={() => notify("Notice download started")}
                className="mt-5 text-sm font-semibold text-[#0f766e]"
              >
                <Download size={15} className="mr-1 inline" />
                Official document
              </button>
            </Card>
          ))}
        </div>
      </>
    );
  return (
    <>
      <PageHeader
        title="Report an issue"
        description="Create a helpdesk ticket and follow its resolution."
      />
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h2 className="font-bold">Create new ticket</h2>
          <div className="mt-5 space-y-4">
            <input
              placeholder="Subject"
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-3 text-sm"
            />
            <select className="w-full rounded-xl border border-[#e2e8f0] px-3 py-3 text-sm">
              <option>Academic</option>
              <option>Fee / Billing</option>
              <option>Attendance correction</option>
            </select>
            <textarea
              placeholder="Describe your issue..."
              rows={5}
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-3 text-sm"
            />
            <label className="flex cursor-pointer justify-center gap-2 rounded-xl border border-dashed border-[#0f766e] bg-[#f0fdfa] p-4 text-sm text-[#0f766e]">
              <Upload size={16} /> Attach screenshot
              <input type="file" className="sr-only" />
            </label>
            <button
              onClick={() => notify("Ticket created successfully")}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f766e] px-4 py-3 text-sm font-semibold text-white"
            >
              <Send size={16} /> Submit ticket
            </button>
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <h2 className="font-bold">Ticket history</h2>
          <div className="mt-4 space-y-3">
            {tickets.map((ticket) => (
              <div
                className="rounded-xl border border-[#e2e8f0] p-4"
                key={ticket.id}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#0f766e]">
                      {ticket.id} · {ticket.category}
                    </p>
                    <b className="mt-1 block">{ticket.subject}</b>
                    <p className="mt-1 text-xs text-slate-400">
                      {ticket.response}
                    </p>
                  </div>
                  <Pill tone={ticket.status === "Resolved" ? "green" : "blue"}>
                    {ticket.status}
                  </Pill>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
function List({
  title,
  description,
  items,
  onAction,
}: {
  title: string;
  description: string;
  items: { title: string; meta: string; detail: string; status: string }[];
  onAction: () => void;
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="space-y-4">
        {items.map((item) => (
          <Card key={item.title}>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <Pill tone={item.status === "Graded" ? "green" : "amber"}>
                  {item.status}
                </Pill>
                <h2 className="mt-3 font-bold">{item.title}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {item.meta} · {item.detail}
                </p>
              </div>
              <button
                onClick={onAction}
                className="rounded-xl bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Plus size={15} className="mr-1 inline" />
                Submit homework
              </button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
