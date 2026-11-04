"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Panel } from "@/components/portal/ui"; // Adjusted import based on your code
import { supabase } from "@/lib/supabase";

// Helper for formatted today date
const getTodayDate = () => {
  const d = new Date();
  return d.toISOString().split("T")[0];
};

export default function NewStudentPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSuccessAnimated, setIsSuccessAnimated] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  
  // NAYA STATE: Generated credentials store karne ke liye
  const [generatedCreds, setGeneratedCreds] = useState<{rollNo: string, password: string} | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    // Section 1: Academic & Admission
    rollNo: `STD-${Math.floor(1000 + Math.random() * 9000)}`,
    admissionDate: getTodayDate(),
    session: "2026–2027",
    class: "4",
    section: "A",
    admissionFee: 15000,
    monthlyFee: 8500,

    // Section 2: Student Personal Info
    fullName: "",
    dob: "2016-04-12",
    gender: "Female",
    religion: "Islam",
    bloodGroup: "B+",
    bForm: Array(13).fill(""),
    avatarPreview: "",

    // Section 3: Parents / Guardian Info
    fatherName: "",
    fatherOccupation: "Software Engineer",
    fatherCnic: Array(13).fill(""),
    motherName: "",
    motherOccupation: "Teacher",
    motherCnic: "42101-1234567-2",

    // Section 4: Contact & Residence Details
    primaryMobile: "+92 300 1234567",
    emergencyContact: "+92 321 9876543",
    email: "parent@example.com",
    presentAddress: "House 12-B, Block 4, Gulshan-e-Iqbal, Karachi",
    permanentAddress: "House 12-B, Block 4, Gulshan-e-Iqbal, Karachi",
    sameAddress: true,

    // Section 5: Previous School & Documents Checklist
    previousSchool: "Beaconhouse School System",
    lastClassPassed: "Class 3",
    docs: {
      bFormCopy: true,
      fatherCnicCopy: true,
      motherCnicCopy: true,
      slcOriginal: false,
      resultCard: true,
    },
  });

  const stepsList = [
    { num: 1, title: "Academic & Admission" },
    { num: 2, title: "Personal Details" },
    { num: 3, title: "Parents & Guardian" },
    { num: 4, title: "Contact & Residence" },
    { num: 5, title: "School & Checklist" },
    { num: 6, title: "Review & Submit" },
  ];

  // Helper for 13-box CNIC Input Handling
  const handleDigitChange = (
    field: "bForm" | "fatherCnic",
    index: number,
    value: string
  ) => {
    if (!/^\d*$/.test(value)) return;
    const cleanChar = value.slice(-1);
    const updated = [...formData[field]];
    updated[index] = cleanChar;
    setFormData({ ...formData, [field]: updated });

    // Auto Focus Next Box
    if (cleanChar && index < 12) {
      const nextInput = document.getElementById(`${field}-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handleDigitKeyDown = (
    field: "bForm" | "fatherCnic",
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !formData[field][index] && index > 0) {
      const prevInput = document.getElementById(`${field}-${index - 1}`);
      prevInput?.focus();
    }
  };

  // Image Upload Handler
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, avatarPreview: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  // Final Submit Handler (Direct Supabase Database Insert)
  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      let finalAvatarUrl = formData.avatarPreview;

      if (avatarFile) {
        const fileExt = avatarFile.name.split(".").pop();
        const fileName = `${formData.rollNo}-${Date.now()}.${fileExt}`;
        const { data: uploadData, error: uploadErr } = await supabase.storage
          .from("fee-receipts")
          .upload(`avatars/${fileName}`, avatarFile);

        if (!uploadErr && uploadData) {
          const { data: publicUrlData } = supabase.storage
            .from("fee-receipts")
            .getPublicUrl(uploadData.path);
          finalAvatarUrl = publicUrlData.publicUrl;
        }
      }

      const uniqueSuffix = Math.floor(10000 + Math.random() * 90000);
      const studentId = `STD-${Date.now()}-${uniqueSuffix}`;
      
      // CREDENTIALS GENERATION
      const uniqueRollNo = `STD-${Math.floor(100000 + Math.random() * 900000)}`;
      const rawPassword = `std@${uniqueRollNo.trim().toLowerCase()}`;

      const bFormJoined = formData.bForm.join("");
      const fatherCnicJoined = formData.fatherCnic.join("");

      const studentPayload = {
        id: studentId,
        roll_no: uniqueRollNo,
        name: formData.fullName || "New Student",
        full_name: formData.fullName || "New Student",
        avatar: finalAvatarUrl || null,
        grade: formData.class,
        section: formData.section,
        session: formData.session,
        academic_year: formData.session,
        status: "Active",
        admission_date: formData.admissionDate,
        admission_fee: Number(formData.admissionFee || 0),
        monthly_fee: Number(formData.monthlyFee || 0),
        dob: formData.dob || null,
        gender: formData.gender,
        religion: formData.religion,
        blood_group: formData.bloodGroup,
        b_form: bFormJoined,
        father_name: formData.fatherName,
        father_occupation: formData.fatherOccupation,
        father_cnic: fatherCnicJoined,
        mother_name: formData.motherName,
        mother_occupation: formData.motherOccupation,
        mother_cnic: formData.motherCnic,
        primary_mobile: formData.primaryMobile,
        father_contact: formData.primaryMobile,
        emergency_contact: formData.emergencyContact,
        email: formData.email,
        guardian_email: formData.email,
        present_address: formData.presentAddress,
        permanent_address: formData.sameAddress ? formData.presentAddress : formData.permanentAddress,
        same_address: formData.sameAddress,
        previous_school: formData.previousSchool,
        last_class_passed: formData.lastClassPassed,
        docs: formData.docs,
      };

      const feePayload = {
        id: `INV-${Date.now().toString().slice(-6)}`,
        challan_no: `CH-${Math.floor(10000 + Math.random() * 90000)}`,
        student_name: formData.fullName,
        roll_no: uniqueRollNo,
        guardian_name: formData.fatherName,
        grade: formData.class,
        section: formData.section,
        month: "Admission & Registration",
        tuition_fee: Number(formData.monthlyFee || 0),
        lab_exam_fee: 0,
        fine: 0,
        total_amount: Number(formData.admissionFee || 0) + Number(formData.monthlyFee || 0),
        due_date: formData.admissionDate,
        status: "UnPaid",
      };

      // Call Backend API Route
      const res = await fetch("/api/admin/register-student", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": process.env.NEXT_PUBLIC_ADMIN_MASTER_KEY || "",
        },
        body: JSON.stringify({
          studentId,
          rollNo: uniqueRollNo,
          rawPassword,
          studentData: studentPayload,
          feeData: feePayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to register student");

      // Set State for Display
      setGeneratedCreds({ rollNo: uniqueRollNo, password: rawPassword });
      setIsSuccessAnimated(true);
      // Auto-redirect hta dia gaya hai takay credentials parhay ja sakein

    } catch (err: unknown) {
      const errObj = err as Error;
      alert("Error registering student: " + errObj.message);
    }
  };

  // NAYA FUNCTION: WhatsApp pe credentials bhejne ke liye
  const handleSendWhatsApp = () => {
    if (!generatedCreds) return;
    
    // Sirf digits nikalne ke liye
    const phone = formData.primaryMobile.replace(/[^0-9]/g, ""); 
    
    const message = `*Admission Successful!*\n\nWelcome to School, ${formData.fullName}.\nHere are your portal credentials:\n\n*Roll No:* ${generatedCreds.rollNo}\n*Password:* ${generatedCreds.password}\n\nPlease keep this safe.`;
    
    // Direct WhatsApp API link open karega
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, "_blank");
  };

  return (
    <div className="space-y-6 pb-16 relative">
      <style jsx global>{`
        @keyframes strokeCheck {
          0% { stroke-dashoffset: 50; transform: scale(0.7); opacity: 0; }
          50% { stroke-dashoffset: 0; transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes popCircle {
          0% { transform: scale(0.3); opacity: 0; }
          70% { transform: scale(1.1); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .anim-pop {
          animation: popCircle 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        .anim-check {
          stroke-dasharray: 50;
          animation: strokeCheck 0.7s 0.25s cubic-bezier(0.65, 0, 0.45, 1) forwards;
        }
      `}</style>

      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin/students" className="text-xs font-semibold text-teal-700 hover:underline">
            ← Cancel &amp; Back to Directory
          </Link>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="text-2xl font-bold text-slate-900">New Student Admission</h1>
            <span className="rounded-full bg-teal-50 text-teal-800 text-xs font-bold px-3 py-1 border border-teal-200">
              Session 2026–2027
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">Complete the 5-phase registration process to enroll a new pupil.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-400">Step {currentStep} of 6</span>
        </div>
      </div>

      {/* 5-PHASE CONNECTED STEPPER PROGRESS BAR */}
      <Panel>
        <div className="relative py-2">
          <div className="absolute top-5 left-6 right-6 h-1 bg-slate-200 -z-0 rounded-full" />
          <div
            className="absolute top-5 left-6 h-1 bg-teal-700 -z-0 rounded-full transition-all duration-500 ease-in-out"
            style={{ width: `${((currentStep - 1) / (stepsList.length - 1)) * 95}%` }}
          />

          <div className="flex items-center justify-between relative z-10">
            {stepsList.map((st) => {
              const isPassed = currentStep > st.num;
              const isCurrent = currentStep === st.num;

              return (
                <div
                  key={st.num}
                  className="flex flex-col items-center cursor-pointer group"
                  onClick={() => {
                    if (st.num < currentStep) setCurrentStep(st.num);
                  }}
                >
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 shadow-sm ${
                    isPassed ? "bg-teal-700 text-white ring-4 ring-teal-50 scale-100"
                    : isCurrent ? "bg-white text-teal-700 ring-4 ring-teal-600/30 border-2 border-teal-700 scale-110 font-extrabold"
                    : "bg-white text-slate-400 border border-slate-200"
                  }`}>
                    {isPassed ? <span className="text-sm font-black">✓</span> : st.num}
                  </div>
                  <span className={`mt-2 text-[11px] font-semibold transition-colors hidden sm:block ${
                    isCurrent ? "text-teal-900 font-bold" : isPassed ? "text-teal-700" : "text-slate-400"
                  }`}>
                    {st.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </Panel>

      {/* FORM SECTIONS (ANIMATED TABS) */}
      <form onSubmit={(e) => e.preventDefault()}>
        
        {/* PHASE 1: ACADEMIC & ADMISSION INFO */}
        {currentStep === 1 && (
          <div className="transition-all duration-300 transform opacity-100 translate-y-0 space-y-6">
            <Panel>
              <div className="border-b border-slate-100 pb-3 mb-5">
                <h2 className="text-base font-bold text-slate-800">Section 1: Academic &amp; Admission Info</h2>
                <p className="text-xs text-slate-500 mt-0.5">Institutional registration numbers and fee specifications.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Admission / Roll Number</label>
                  <div className="flex items-center gap-2">
                    <span className="h-10 px-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 font-mono font-bold flex items-center text-sm shadow-inner">
                      {formData.rollNo}
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">(Auto-Generated Permanent ID)</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-semibold text-slate-700">Admission Date (DD:MM:YYYY)</label>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, admissionDate: getTodayDate() })}
                      className="text-[11px] font-bold text-teal-700 hover:text-teal-900 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200 transition"
                    >
                      ⚡ Today
                    </button>
                  </div>
                  <input
                    type="date"
                    value={formData.admissionDate}
                    onChange={(e) => setFormData({ ...formData, admissionDate: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Academic Year / Session</label>
                  <input
                    type="text"
                    value={formData.session}
                    onChange={(e) => setFormData({ ...formData, session: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5">Class</label>
                    <select
                      value={formData.class}
                      onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                    >
                      {["Playgroup", "Nursery", "KG", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"].map((cls) => (
                        <option key={cls} value={cls}>{cls}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5">Section</label>
                    <select
                      value={formData.section}
                      onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                    >
                      <option value="A">Section A</option>
                      <option value="B">Section B</option>
                      <option value="C">Section C</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Admission / Registration Fee (Rs.)</label>
                  <input
                    type="number"
                    value={formData.admissionFee}
                    onChange={(e) => setFormData({ ...formData, admissionFee: Number(e.target.value) })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-semibold text-slate-800 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Monthly Tuition Fee (Rs.)</label>
                  <input
                    type="number"
                    value={formData.monthlyFee}
                    onChange={(e) => setFormData({ ...formData, monthlyFee: Number(e.target.value) })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-semibold text-slate-800 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
            </Panel>
          </div>
        )}

        {/* PHASE 2: STUDENT PERSONAL INFO */}
        {currentStep === 2 && (
          <div className="transition-all duration-300 transform opacity-100 translate-y-0 space-y-6">
            <Panel>
              <div className="border-b border-slate-100 pb-3 mb-5">
                <h2 className="text-base font-bold text-slate-800">Section 2: Student Personal Info</h2>
                <p className="text-xs text-slate-500 mt-0.5">Birth credentials, identity data, and photograph.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1.5">Full Name (As per B-Form)</label>
                  <input
                    type="text"
                    placeholder="e.g. Zara Tariq Ahmed"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Date of Birth</label>
                  <input
                    type="date"
                    value={formData.dob}
                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-2">Gender</label>
                  <div className="flex items-center gap-4 h-9">
                    {["Female", "Male", "Other"].map((g) => (
                      <label key={g} className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                        <input
                          type="radio"
                          name="gender"
                          value={g}
                          checked={formData.gender === g}
                          onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                          className="h-4 w-4 accent-teal-700"
                        />
                        {g}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Religion</label>
                  <select
                    value={formData.religion}
                    onChange={(e) => setFormData({ ...formData, religion: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Islam">Islam</option>
                    <option value="Christianity">Christianity</option>
                    <option value="Hinduism">Hinduism</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Blood Group</label>
                  <select
                    value={formData.bloodGroup}
                    onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  >
                    {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-", "Unknown"].map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <label className="font-semibold text-slate-800">Student B-Form / CNIC Number (13 Digits)</label>
                    <span className="text-[11px] font-mono text-slate-400">Format: XXXXX - XXXXXXX - X</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-1">
                      {[0, 1, 2, 3, 4].map((idx) => (
                        <input
                          key={idx}
                          id={`bForm-${idx}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={formData.bForm[idx] || ""}
                          onChange={(e) => handleDigitChange("bForm", idx, e.target.value)}
                          onKeyDown={(e) => handleDigitKeyDown("bForm", idx, e)}
                          className="h-10 w-8 sm:w-9 text-center font-mono font-bold text-sm rounded-lg border border-slate-300 bg-white focus:border-teal-700 focus:ring-2 focus:ring-teal-100 focus:outline-none transition-all"
                        />
                      ))}
                    </div>

                    <span className="text-slate-400 font-bold text-lg">-</span>

                    <div className="flex items-center gap-1">
                      {[5, 6, 7, 8, 9, 10, 11].map((idx) => (
                        <input
                          key={idx}
                          id={`bForm-${idx}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={formData.bForm[idx] || ""}
                          onChange={(e) => handleDigitChange("bForm", idx, e.target.value)}
                          onKeyDown={(e) => handleDigitKeyDown("bForm", idx, e)}
                          className="h-10 w-8 sm:w-9 text-center font-mono font-bold text-sm rounded-lg border border-slate-300 bg-white focus:border-teal-700 focus:ring-2 focus:ring-teal-100 focus:outline-none transition-all"
                        />
                      ))}
                    </div>

                    <span className="text-slate-400 font-bold text-lg">-</span>

                    <div>
                      <input
                        id="bForm-12"
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={formData.bForm[12] || ""}
                        onChange={(e) => handleDigitChange("bForm", 12, e.target.value)}
                        onKeyDown={(e) => handleDigitKeyDown("bForm", 12, e)}
                        className="h-10 w-8 sm:w-9 text-center font-mono font-bold text-sm rounded-lg border border-slate-300 bg-white focus:border-teal-700 focus:ring-2 focus:ring-teal-100 focus:outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1.5">Student Passport Photo</label>
                  <div className="flex items-center gap-4 p-4 rounded-2xl border-2 border-dashed border-slate-200 bg-white hover:border-teal-400 transition-colors">
                    {formData.avatarPreview ? (
                      <img src={formData.avatarPreview} alt="Preview" className="h-16 w-16 rounded-xl object-cover ring-2 ring-teal-600/30 shrink-0" />
                    ) : (
                      <div className="h-16 w-16 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center font-bold text-xl shrink-0">
                        📷
                      </div>
                    )}
                    <div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 cursor-pointer"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">JPG, PNG supported. Max file size: 2MB.</p>
                    </div>
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        )}

        {/* PHASE 3: PARENTS / GUARDIAN INFO */}
        {currentStep === 3 && (
          <div className="transition-all duration-300 transform opacity-100 translate-y-0 space-y-6">
            <Panel>
              <div className="border-b border-slate-100 pb-3 mb-5">
                <h2 className="text-base font-bold text-slate-800">Section 3: Parents / Guardian Info</h2>
                <p className="text-xs text-slate-500 mt-0.5">Guardian particulars and CNIC registry for verification.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Father's Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Tariq Ahmed Khan"
                    value={formData.fatherName}
                    onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Father's Profession / Occupation</label>
                  <input
                    type="text"
                    value={formData.fatherOccupation}
                    onChange={(e) => setFormData({ ...formData, fatherOccupation: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <label className="font-semibold text-slate-800">Father's CNIC (13 Digits)</label>
                    <span className="text-[11px] font-mono text-slate-400">XXXXX - XXXXXXX - X</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-1">
                      {[0, 1, 2, 3, 4].map((idx) => (
                        <input
                          key={idx}
                          id={`fatherCnic-${idx}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={formData.fatherCnic[idx] || ""}
                          onChange={(e) => handleDigitChange("fatherCnic", idx, e.target.value)}
                          onKeyDown={(e) => handleDigitKeyDown("fatherCnic", idx, e)}
                          className="h-10 w-8 sm:w-9 text-center font-mono font-bold text-sm rounded-lg border border-slate-300 bg-white focus:border-teal-700 focus:ring-2 focus:ring-teal-100 focus:outline-none transition-all"
                        />
                      ))}
                    </div>

                    <span className="text-slate-400 font-bold text-lg">-</span>

                    <div className="flex items-center gap-1">
                      {[5, 6, 7, 8, 9, 10, 11].map((idx) => (
                        <input
                          key={idx}
                          id={`fatherCnic-${idx}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={formData.fatherCnic[idx] || ""}
                          onChange={(e) => handleDigitChange("fatherCnic", idx, e.target.value)}
                          onKeyDown={(e) => handleDigitKeyDown("fatherCnic", idx, e)}
                          className="h-10 w-8 sm:w-9 text-center font-mono font-bold text-sm rounded-lg border border-slate-300 bg-white focus:border-teal-700 focus:ring-2 focus:ring-teal-100 focus:outline-none transition-all"
                        />
                      ))}
                    </div>

                    <span className="text-slate-400 font-bold text-lg">-</span>

                    <div>
                      <input
                        id="fatherCnic-12"
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={formData.fatherCnic[12] || ""}
                        onChange={(e) => handleDigitChange("fatherCnic", 12, e.target.value)}
                        onKeyDown={(e) => handleDigitKeyDown("fatherCnic", 12, e)}
                        className="h-10 w-8 sm:w-9 text-center font-mono font-bold text-sm rounded-lg border border-slate-300 bg-white focus:border-teal-700 focus:ring-2 focus:ring-teal-100 focus:outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Mother's Name</label>
                  <input
                    type="text"
                    value={formData.motherName}
                    onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                    placeholder="e.g. Sadia Tariq"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Mother's Occupation</label>
                  <input
                    type="text"
                    value={formData.motherOccupation}
                    onChange={(e) => setFormData({ ...formData, motherOccupation: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1.5">Mother's CNIC (Standard Format)</label>
                  <input
                    type="text"
                    value={formData.motherCnic}
                    onChange={(e) => setFormData({ ...formData, motherCnic: e.target.value })}
                    placeholder="42101-XXXXXXX-X"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
            </Panel>
          </div>
        )}

        {/* PHASE 4: CONTACT & RESIDENCE DETAILS */}
        {currentStep === 4 && (
          <div className="transition-all duration-300 transform opacity-100 translate-y-0 space-y-6">
            <Panel>
              <div className="border-b border-slate-100 pb-3 mb-5">
                <h2 className="text-base font-bold text-slate-800">Section 4: Contact &amp; Residence Details</h2>
                <p className="text-xs text-slate-500 mt-0.5">Notification numbers and residential geo-details.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Primary Mobile Number (WhatsApp)</label>
                  <input
                    type="text"
                    value={formData.primaryMobile}
                    onChange={(e) => setFormData({ ...formData, primaryMobile: e.target.value })}
                    placeholder="+92 300 XXXXXXX"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Emergency Contact Number</label>
                  <input
                    type="text"
                    value={formData.emergencyContact}
                    onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                    placeholder="+92 321 XXXXXXX"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                    required
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1.5">Email Address (Optional)</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="parent@example.com"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1.5">Present Residential Address</label>
                  <textarea
                    rows={2}
                    value={formData.presentAddress}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData({
                        ...formData,
                        presentAddress: val,
                        permanentAddress: formData.sameAddress ? val : formData.permanentAddress,
                      });
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                    required
                  />
                </div>

                <div className="md:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-semibold text-slate-700">Permanent Address</label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-teal-800">
                      <input
                        type="checkbox"
                        checked={formData.sameAddress}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormData({
                            ...formData,
                            sameAddress: checked,
                            permanentAddress: checked ? formData.presentAddress : "",
                          });
                        }}
                        className="rounded accent-teal-700"
                      />
                      Same as Present Address
                    </label>
                  </div>
                  <textarea
                    rows={2}
                    disabled={formData.sameAddress}
                    value={formData.permanentAddress}
                    onChange={(e) => setFormData({ ...formData, permanentAddress: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                    required
                  />
                </div>
              </div>
            </Panel>
          </div>
        )}

        {/* PHASE 5: PREVIOUS SCHOOL & DOCUMENTS CHECKLIST */}
        {currentStep === 5 && (
          <div className="transition-all duration-300 transform opacity-100 translate-y-0 space-y-6">
            <Panel>
              <div className="border-b border-slate-100 pb-3 mb-5">
                <h2 className="text-base font-bold text-slate-800">Section 5: Previous School &amp; Documents</h2>
                <p className="text-xs text-slate-500 mt-0.5">Academic history and verified physical document checklist.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Previous School Attended</label>
                  <input
                    type="text"
                    value={formData.previousSchool}
                    onChange={(e) => setFormData({ ...formData, previousSchool: e.target.value })}
                    placeholder="e.g. City Grammar School"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Last Class Passed</label>
                  <input
                    type="text"
                    value={formData.lastClassPassed}
                    onChange={(e) => setFormData({ ...formData, lastClassPassed: e.target.value })}
                    placeholder="e.g. Class 3"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2 mt-2">
                  <label className="block font-bold text-slate-800 uppercase tracking-wider mb-2">
                    Physical Documents Submitted Checklist
                  </label>
                  <div className="space-y-2 rounded-2xl bg-slate-50 border border-slate-200 p-4">
                    {[
                      { key: "bFormCopy", label: "Student B-Form Attested Copy" },
                      { key: "fatherCnicCopy", label: "Father CNIC Attested Copy" },
                      { key: "motherCnicCopy", label: "Mother CNIC Copy" },
                      { key: "slcOriginal", label: "School Leaving Certificate (SLC) Original" },
                      { key: "resultCard", label: "Previous Class Result / Progress Card" },
                    ].map((docItem) => (
                      <label
                        key={docItem.key}
                        className="flex items-center gap-3 p-2 rounded-xl bg-white border border-slate-200/80 hover:border-teal-500 cursor-pointer transition shadow-xs"
                      >
                        <input
                          type="checkbox"
                          checked={(formData.docs as Record<string, boolean>)[docItem.key]}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              docs: {
                                ...formData.docs,
                                [docItem.key]: e.target.checked,
                              },
                            })
                          }
                          className="h-4 w-4 rounded accent-teal-700 cursor-pointer"
                        />
                        <span className="font-semibold text-slate-700 text-xs">{docItem.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        )}

        {/* PHASE 6: FINAL REVIEW DOSSIER */}
        {currentStep === 6 && (
          <div className="transition-all duration-300 transform opacity-100 translate-y-0 space-y-6">
            <Panel>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-5">
                <div>
                  <h2 className="text-base font-bold text-slate-800">Step 6: Review &amp; Confirm Registration</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Please inspect all collected data before committing to the database.</p>
                </div>
                <span className="rounded-xl bg-amber-50 text-amber-800 text-xs font-bold px-3 py-1 border border-amber-200">
                  Ready for Admission
                </span>
              </div>

              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-2xl bg-teal-50/40 border border-teal-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {formData.avatarPreview ? (
                      <img src={formData.avatarPreview} alt="Preview" className="h-14 w-14 rounded-2xl object-cover ring-2 ring-teal-600/30" />
                    ) : (
                      <div className="h-14 w-14 rounded-2xl bg-teal-200 text-teal-800 font-bold text-xl flex items-center justify-center">
                        {formData.fullName.charAt(0) || "S"}
                      </div>
                    )}
                    <div>
                      <h3 className="text-base font-bold text-slate-800">{formData.fullName || "Student Name Pending"}</h3>
                      <p className="text-slate-500">
                        Class: <b>{formData.class} {formData.section}</b> • Roll No: {" "}
                        <span className="font-mono font-bold text-teal-800">{formData.rollNo}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Admission Date</span>
                    <p className="font-semibold text-slate-800">{formData.admissionDate}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">Identity &amp; Parentage</span>
                    <div className="flex justify-between"><span className="text-slate-500">B-Form:</span><span className="font-mono font-bold text-slate-800">{formData.bForm.join("") || "Not Specified"}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Father's Name:</span><span className="font-semibold text-slate-800">{formData.fatherName || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Father CNIC:</span><span className="font-mono text-slate-800">{formData.fatherCnic.join("") || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Emergency Phone:</span><span className="font-mono text-slate-800">{formData.emergencyContact}</span></div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">Tuition &amp; Dues Structure</span>
                    <div className="flex justify-between"><span className="text-slate-500">Registration Fee:</span><span className="font-bold text-slate-800">Rs. {formData.admissionFee.toLocaleString()}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Monthly Fee:</span><span className="font-bold text-teal-800">Rs. {formData.monthlyFee.toLocaleString()}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Alerts Mobile:</span><span className="font-mono text-slate-800">{formData.primaryMobile}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Previous SLC:</span><span className="font-semibold text-slate-800">{formData.docs.slcOriginal ? "Submitted ✓" : "Pending"}</span></div>
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        )}

        {/* BOTTOM WIZARD CONTROLS */}
        <div className="flex items-center justify-between pt-4">
          <button
            type="button"
            disabled={currentStep === 1}
            onClick={() => setCurrentStep((prev) => Math.max(prev - 1, 1))}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-30 disabled:pointer-events-none transition"
          >
            ← Previous Section
          </button>

          <div className="flex items-center gap-3">
            {currentStep < 6 ? (
              <button
                type="button"
                onClick={() => setCurrentStep((prev) => Math.min(prev + 1, 6))}
                className="px-6 py-2.5 rounded-xl bg-teal-700 text-xs font-semibold text-white hover:bg-teal-800 shadow-sm transition active:scale-95"
              >
                Save &amp; Continue →
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinalSubmit}
                className="px-8 py-3 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700 shadow-md transition-all active:scale-95 flex items-center gap-2"
              >
                <span>✓</span> Confirm &amp; Save Student
              </button>
            )}
          </div>
        </div>
      </form>

      {/* CENTER POPUP ANIMATED TICK MARK ON SAVE (WITH CREDENTIALS) */}
      {isSuccessAnimated && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md transition-all duration-500 p-4">
          <div className="anim-pop flex flex-col items-center justify-center rounded-3xl bg-white p-6 sm:p-10 shadow-2xl border border-slate-100 w-full max-w-sm text-center">
            
            <div className="relative w-20 h-20 mb-4">
              <svg className="w-full h-full" viewBox="0 0 100 100" fill="none">
                <circle cx="50" cy="50" r="45" className="stroke-emerald-100" strokeWidth="8" />
                <circle cx="50" cy="50" r="45" className="stroke-emerald-600" strokeWidth="8" strokeLinecap="round" />
                <path d="M 30 52 L 44 66 L 70 38" fill="transparent" stroke="#059669" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" className="anim-check" />
              </svg>
            </div>

            <h3 className="text-xl font-extrabold text-slate-800">Admission Successful!</h3>
            
            {/* CREDENTIALS BOX */}
            {generatedCreds && (
              <div className="mt-5 w-full bg-slate-50 p-4 rounded-xl border border-slate-200 text-left">
                <p className="text-xs font-semibold text-slate-500 mb-3 border-b border-slate-200 pb-2">Student Portal Credentials</p>
                <div className="flex justify-between mb-2">
                  <span className="font-semibold text-slate-700 text-sm">Roll No:</span>
                  <span className="font-mono font-bold text-teal-800 text-sm">{generatedCreds.rollNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-700 text-sm">Password:</span>
                  <span className="font-mono font-bold text-teal-800 text-sm">{generatedCreds.password}</span>
                </div>
              </div>
            )}

            {/* ACTION BUTTONS */}
            <div className="w-full mt-6 space-y-3">
              <button
                onClick={handleSendWhatsApp}
                className="w-full py-3 bg-[#25D366] text-white text-sm font-bold rounded-xl hover:bg-[#20b958] transition flex justify-center items-center gap-2 shadow-sm"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>
                Send via WhatsApp
              </button>
              
              <button
                onClick={() => router.push("/admin/students")}
                className="w-full py-3 bg-slate-800 text-white text-sm font-bold rounded-xl hover:bg-slate-900 transition shadow-sm"
              >
                Done & Go to Directory
              </button>
            </div>
            
          </div>
        </div>
      )}
    </div>
  );
}