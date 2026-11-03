"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Panel } from "@/components/portal/ui";
import { supabase } from "@/lib/supabase";

interface TeacherRow {
  id: string;
  name: string;
  employeeCode: string;
  subject: string;
  department: string;
  assignedClasses: string;
  phone: string;
  status: "Active" | "On leave" | "Resigned";
  avatar?: string;
}

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<TeacherRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [departmentFilter, setDepartmentFilter] = useState("All");

  // Delete Modal States
  const [teacherToDelete, setTeacherToDelete] = useState<TeacherRow | null>(null);

  const fetchTeachersFromSupabase = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("teachers")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Supabase Error:", error.message);
        return;
      }

      if (data) {

        const formattedTeachers: TeacherRow[] = data.map((t) => {
          let resolvedAvatar: string | undefined = undefined;

          if (t.photo_url) {
            if (t.photo_url.startsWith("http://") || t.photo_url.startsWith("https://")) {
              // Agar database mein already full URL hai (aur woh xyz nahi hai)
              if (!t.photo_url.includes("xyz.supabase.co")) {
                resolvedAvatar = t.photo_url;
              }
            } else {
              // 🛑 APNI SUPABASE PROJECT REF YAHAN DALIN (Misal: abcdefghijk.supabase.co)
              // Ya agar aapka .env.local theek hai toh process.env.NEXT_PUBLIC_SUPABASE_URL use hoga
              const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://apki-project-ref.supabase.co";
              
              // Yahan "teachers" aapke bucket ka name hai (agar bucket name kuch aur hai toh change kar lein)
              resolvedAvatar = `${supabaseUrl}/storage/v1/object/public/teachers/${t.photo_url}`;
            }
          }


          return {
            id: t.id,
            name: t.full_name || "Unnamed",
            employeeCode: t.emp_code || "EMP-0000",
            subject: t.specialization || "General",
            department: t.assigned_department || "General",
            assignedClasses: t.assigned_subjects_classes || "N/A",
            phone: t.phone || "N/A",
            status: t.is_active === false ? "Resigned" : "Active",
            avatar: resolvedAvatar,
          };
        });

        setTeachers(formattedTeachers);
      }
    } catch (err) {
      console.error("Unexpected error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachersFromSupabase();
  }, []);

  const departments = useMemo(() => {
    const list = Array.from(new Set(teachers.map((t) => t.department)));
    return ["All", ...list];
  }, [teachers]);

  const filteredTeachers = useMemo(() => {
    return teachers.filter((t) => {
      const matchesSearch =
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.employeeCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.phone.includes(searchQuery);

      const matchesStatus = statusFilter === "All" || t.status === statusFilter;
      const matchesDepartment = departmentFilter === "All" || t.department === departmentFilter;

      return matchesSearch && matchesStatus && matchesDepartment;
    });
  }, [teachers, searchQuery, statusFilter, departmentFilter]);

  const confirmDelete = async () => {
    if (!teacherToDelete) return;

    try {
      const { error } = await supabase
        .from("teachers")
        .delete()
        .eq("id", teacherToDelete.id);

      if (error) {
        alert(`Delete failed: ${error.message}`);
        return;
      }

      setTeachers((prev) => prev.filter((t) => t.id !== teacherToDelete.id));
      setTeacherToDelete(null);
    } catch (err) {
      console.error("Error deleting teacher:", err);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP HEADER & DIRECTORY METRICS */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-800 bg-teal-50 px-2.5 py-1 rounded-md border border-teal-100">
            People &amp; Payroll
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Teachers Directory</h1>
          <p className="text-xs text-slate-500">
            Keep your faculty directory, class assignments, and individual profiles up to date.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/teachers/add"
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 text-xs font-bold text-white hover:bg-teal-800 transition shadow-sm active:scale-95"
          >
            <span>+</span> Add Teacher
          </Link>
        </div>
      </div>

      {/* 2. STATS OVERVIEW CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">Total Faculty</span>
          <p className="text-2xl font-black text-slate-800 mt-1">{teachers.length}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-emerald-200 bg-emerald-50/20 shadow-sm">
          <span className="text-xs font-semibold text-emerald-700">Active Teachers</span>
          <p className="text-2xl font-black text-emerald-800 mt-1">
            {teachers.filter((t) => t.status === "Active").length}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-amber-200 bg-amber-50/20 shadow-sm">
          <span className="text-xs font-semibold text-amber-700">On Leave</span>
          <p className="text-2xl font-black text-amber-800 mt-1">
            {teachers.filter((t) => t.status === "On leave").length}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">Departments</span>
          <p className="text-2xl font-black text-slate-800 mt-1">{departments.length - 1}</p>
        </div>
      </div>

      {/* 3. SEARCH & MULTI-FILTER BAR */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[260px]">
            <input
              type="text"
              placeholder="Search by teacher name, subject, code, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-4 text-xs font-medium text-slate-800 placeholder-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none transition"
            />
            <span className="absolute left-3 top-2.5 text-slate-400 text-sm">🔍</span>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-500">Department:</span>
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
              >
                {departments.map((dep) => (
                  <option key={dep} value={dep}>
                    {dep}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-500">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="On leave">On leave</option>
                <option value="Resigned">Resigned</option>
              </select>
            </div>

            {(searchQuery || statusFilter !== "All" || departmentFilter !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("All");
                  setDepartmentFilter("All");
                }}
                className="px-2.5 py-1.5 text-xs text-rose-600 hover:text-rose-800 font-semibold transition"
              >
                Reset ✕
              </button>
            )}
          </div>
        </div>

        {/* 4. DATA TABLE */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Teacher</th>
                <th className="px-4 py-3">Subject &amp; Dept</th>
                <th className="px-4 py-3">Assigned Classes</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Loading teachers from database...
                  </td>
                </tr>
              ) : filteredTeachers.length > 0 ? (
                filteredTeachers.map((teacher) => (
                  <tr key={teacher.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Teacher Photo & Name */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-teal-100 overflow-hidden flex-shrink-0 flex items-center justify-center font-bold text-teal-800 text-xs">
                          {teacher.avatar ? (
                            <img
                              src={teacher.avatar}
                              alt={teacher.name}
                              className="h-full w-full object-cover"
                              onError={(e) => {
                                // Agar image load na ho toh gracefully hide kar ke initials dikhayein
                                (e.currentTarget.parentNode as HTMLElement).innerHTML = teacher.name.charAt(0);
                              }}
                            />
                          ) : (
                            teacher.name.charAt(0)
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 leading-tight">{teacher.name}</p>
                          <span className="font-mono text-[10px] text-slate-400 font-medium">
                            {teacher.employeeCode}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Subject & Dept */}
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{teacher.subject}</p>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {teacher.department}
                      </span>
                    </td>

                    {/* Assigned Classes */}
                    <td className="px-4 py-3 font-medium text-teal-800">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-teal-50 border border-teal-100 font-semibold">
                        {teacher.assignedClasses}
                      </span>
                    </td>

                    {/* Phone */}
                    <td className="px-4 py-3 font-mono text-slate-600 font-medium">
                      {teacher.phone}
                    </td>

                    {/* Status Badge */}
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold text-[11px] ${
                          teacher.status === "Active"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            teacher.status === "Active" ? "bg-emerald-600" : "bg-amber-500"
                          }`}
                        />
                        {teacher.status}
                      </span>
                    </td>

                    {/* ACTIONS */}
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/teachers/${teacher.id}`}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold text-teal-700 hover:bg-teal-50 hover:border-teal-300 transition shadow-sm active:scale-95"
                          title="Open Full Faculty Dossier"
                        >
                          <span>👁️</span> Full Profile
                        </Link>

                        <button
                          type="button"
                          onClick={() => setTeacherToDelete(teacher)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 transition shadow-sm active:scale-95"
                          title="Delete Faculty Record"
                        >
                          <span>🗑️</span> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No faculty records found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* CONFIRMATION DELETE MODAL */}
      {teacherToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setTeacherToDelete(null)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
          />

          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 z-10 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 text-2xl font-bold">
              🗑️
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900">Delete Faculty Record?</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Are you sure you want to delete <b>{teacherToDelete.name}</b> ({teacherToDelete.employeeCode})?
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTeacherToDelete(null)}
                className="w-1/2 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="w-1/2 py-2.5 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 shadow-sm transition active:scale-95"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}