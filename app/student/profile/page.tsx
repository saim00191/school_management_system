"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  User,
  Shield,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Lock,
  CheckCircle2,
  AlertCircle,
  Save,
  BookOpen,
  FileText,
  Eye,
  EyeOff,
} from "lucide-react";
import { PageHeader, Card } from "@/components/student-portal/shell";
import { supabase } from "@/lib/supabase";

export default function StudentProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Student Profile State
  const [profile, setProfile] = useState({
    id: "",
    name: "",
    fullName: "",
    avatar: "",
    rollNo: "",
    class: "",
    section: "",
    session: "",
    status: "",
    admissionDate: "",
    monthlyFee: 0,
    admissionFee: 0,
    dob: "",
    gender: "",
    religion: "",
    bloodGroup: "",
    bForm: "",
    fatherName: "",
    fatherOccupation: "",
    fatherCnic: "",
    motherName: "",
    // Editable contact & security fields
    primaryMobile: "",
    emergencyContact: "",
    email: "",
    presentAddress: "",
    permanentAddress: "",
    password: "",
  });

  const getLoggedInRollNo = () => {
    if (typeof window === "undefined") return null;
    const rawStudent = localStorage.getItem("current_student");
    if (!rawStudent) return null;
    try {
      const parsed = JSON.parse(rawStudent);
      return parsed.roll_no || parsed.rollNo || null;
    } catch {
      return null;
    }
  };

  // 1. Fetch Logged-in Student Record & Credentials from Supabase
  const fetchStudentProfile = useCallback(async () => {
    try {
      setLoading(true);
      const activeRollNo = getLoggedInRollNo();

      if (!activeRollNo) {
        setErrorMsg("Koi logged in session nahi mila. Barah-e-karam pehle login karein.");
        setLoading(false);
        return;
      }

      // Fetch Student Record
      const { data: std, error: stdErr } = await supabase
        .from("students")
        .select("*")
        .eq("roll_no", activeRollNo)
        .maybeSingle();

      if (stdErr) throw stdErr;

      if (!std) {
        setErrorMsg("Student record database me nahi mila.");
        setLoading(false);
        return;
      }

      // Fetch Credentials
      const { data: cred } = await supabase
        .from("student_credentials")
        .select("password")
        .eq("student_id", std.id)
        .maybeSingle();

      setProfile({
        id: std.id,
        name: std.name || "",
        fullName: std.full_name || std.name || "",
        avatar: std.avatar || "",
        rollNo: std.roll_no || "",
        class: std.grade || "",
        section: std.section || "",
        session: std.session || std.academic_year || "2026-2027",
        status: std.status || "Active",
        admissionDate: std.admission_date || "",
        monthlyFee: Number(std.monthly_fee || 0),
        admissionFee: Number(std.admission_fee || 0),
        dob: std.dob || "",
        gender: std.gender || "",
        religion: std.religion || "Islam",
        bloodGroup: std.blood_group || "B+",
        bForm: std.b_form || "",
        fatherName: std.father_name || "",
        fatherOccupation: std.father_occupation || "",
        fatherCnic: std.father_cnic || "",
        motherName: std.mother_name || "",
        primaryMobile: std.primary_mobile || std.father_contact || "",
        emergencyContact: std.emergency_contact || "",
        email: std.email || "",
        presentAddress: std.present_address || std.address || "",
        permanentAddress: std.permanent_address || "",
        password: cred?.password || `std@${std.roll_no.toLowerCase()}`,
      });
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || "Data fetch karne me masla hua.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStudentProfile();
  }, [fetchStudentProfile]);

  // 2. Save Editable Info directly to Supabase
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg("");
    setErrorMsg("");

    try {
      // Update editable contact details in students table
      const { error: updateStdErr } = await supabase
        .from("students")
        .update({
          primary_mobile: profile.primaryMobile,
          father_contact: profile.primaryMobile,
          emergency_contact: profile.emergencyContact,
          email: profile.email,
          present_address: profile.presentAddress,
          permanent_address: profile.permanentAddress,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.id);

      if (updateStdErr) throw updateStdErr;

      // Update password in credentials table
      if (profile.password) {
        const { error: credErr } = await supabase
          .from("student_credentials")
          .update({
            password: profile.password.trim(),
            updated_at: new Date().toISOString(),
          })
          .eq("student_id", profile.id);

        if (credErr) throw credErr;
      }

      setSuccessMsg("Profile aur contact details kamyabi se update hogayin!");
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || "Record update karne me nakami hoi.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-xs font-semibold text-slate-500">
        <span className="size-4 animate-spin rounded-full border-2 border-[#0f766e] border-t-transparent mr-2" />
        Loading 
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Account"
        title="Student Profile "
        description="View your verified academic dossier and update your residential contacts."
      />

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-800">
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-700">
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Top Profile Summary Card */}
      <Card className="border-0 bg-gradient-to-r from-[#0f766e] to-[#115e59] text-white shadow-lg">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-white/20 ring-2 ring-white/40 shadow-inner flex items-center justify-center font-bold text-2xl text-white">
              {profile.avatar ? (
                <img
                  src={profile.avatar}
                  alt={profile.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                profile.name.charAt(0) || "S"
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold">{profile.fullName || profile.name}</h2>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold backdrop-blur-sm">
                  {profile.class} · {profile.section}
                </span>
              </div>
              <p className="mt-1 text-xs text-teal-100">
                Roll No: <b className="font-mono">{profile.rollNo}</b> · Session:{" "}
                <b>{profile.session}</b> · Status: <b>{profile.status}</b>
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-black/15 px-4 py-2 text-right backdrop-blur-sm">
            <span className="block text-[10px] uppercase font-bold tracking-wider text-teal-200">
              Admission Date
            </span>
            <span className="text-sm font-semibold">{profile.admissionDate || "—"}</span>
          </div>
        </div>
      </Card>

      <form onSubmit={handleUpdateProfile} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* SECTION 1: READ-ONLY OFFICIAL ACADEMIC INFORMATION */}
          <Card>
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <BookOpen size={18} className="text-[#0f766e]" />
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Official Academic Details (Read-Only)
                </h3>
                <p className="text-[11px] text-slate-400">
                  These records are locked and can only be altered by the school administration.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Assigned Roll No
                </span>
                <p className="font-mono font-bold text-slate-900 mt-1">{profile.rollNo}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Enrolled Class & Section
                </span>
                <p className="font-semibold text-slate-900 mt-1">
                  {profile.class} - {profile.section}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Academic Session
                </span>
                <p className="font-semibold text-slate-900 mt-1">{profile.session}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Enrollment Status
                </span>
                <p className="font-bold text-emerald-700 mt-1">{profile.status}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Monthly Tuition Fee
                </span>
                <p className="font-semibold text-slate-900 mt-1">
                  PKR {profile.monthlyFee.toLocaleString()}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Registration Fee
                </span>
                <p className="font-semibold text-slate-900 mt-1">
                  PKR {profile.admissionFee.toLocaleString()}
                </p>
              </div>
            </div>
          </Card>

          {/* SECTION 2: READ-ONLY PERSONAL IDENTITY */}
          <Card>
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <User size={18} className="text-[#0f766e]" />
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Personal Identity Records (Read-Only)
                </h3>
                <p className="text-[11px] text-slate-400">
                  National identity and lineage verified from official B-Form.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  B-Form / CRC Number
                </span>
                <p className="font-mono font-bold text-slate-900 mt-1">
                  {profile.bForm || "Not Registered"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Date of Birth
                </span>
                <p className="font-semibold text-slate-900 mt-1">{profile.dob || "—"}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Father&apos;s Name
                </span>
                <p className="font-semibold text-slate-900 mt-1">{profile.fatherName || "—"}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Father&apos;s CNIC
                </span>
                <p className="font-mono font-semibold text-slate-900 mt-1">
                  {profile.fatherCnic || "—"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Gender
                </span>
                <p className="font-semibold text-slate-900 mt-1">{profile.gender}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-slate-400 font-semibold uppercase text-[10px]">
                  Blood Group
                </span>
                <p className="font-semibold text-slate-900 mt-1">{profile.bloodGroup}</p>
              </div>
            </div>
          </Card>
        </div>

        {/* SECTION 3: EDITABLE CONTACT, RESIDENCE & CREDENTIALS */}
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-[#0f766e]" />
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Editable Contact & Security Settings
                </h3>
                <p className="text-[11px] text-slate-400">
                  You can update your residential address, alert numbers, and change your password.
                </p>
              </div>
            </div>
            <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-[#0f766e]">
              Editable Fields
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Primary Mobile (SMS / WhatsApp)
              </label>
              <div className="relative">
                <Phone size={14} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  required
                  value={profile.primaryMobile}
                  onChange={(e) => setProfile({ ...profile, primaryMobile: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                  placeholder="+92 300 1234567"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Emergency Contact Number
              </label>
              <div className="relative">
                <Phone size={14} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  required
                  value={profile.emergencyContact}
                  onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                  placeholder="+92 321 9876543"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Registered Email Address
              </label>
              <div className="relative">
                <Mail size={14} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                  placeholder="student@example.com"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Portal Password
              </label>
              <div className="relative">
                <Lock size={14} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={profile.password}
                  onChange={(e) => setProfile({ ...profile, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-9 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                  placeholder="Update your portal password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Present Residential Address
              </label>
              <textarea
                rows={2}
                required
                value={profile.presentAddress}
                onChange={(e) => setProfile({ ...profile, presentAddress: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                placeholder="House / Flat No, Street, Sector, City"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Permanent Address
              </label>
              <textarea
                rows={2}
                value={profile.permanentAddress}
                onChange={(e) => setProfile({ ...profile, permanentAddress: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                placeholder="Permanent residence location"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f766e] px-6 py-2.5 text-xs font-bold text-white shadow-sm shadow-[#0f766e]/30 transition hover:bg-[#115e59] active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <Save size={15} />
              <span>{saving ? "Saving Changes..." : "Save Updated Details"}</span>
            </button>
          </div>
        </Card>
      </form>
    </div>
  );
}