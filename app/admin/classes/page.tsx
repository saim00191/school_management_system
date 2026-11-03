"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Plus,
  Trash2,
  Edit3,
  X,
  Layers,
  Check,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import { Heading } from "@/components/portal/ui";
// TODO: Update this import path based on your Supabase client setup location
import { supabase } from "@/lib/supabase";

interface SectionItem {
  name: string;
  enrolled?: number;
}

interface ClassRecord {
  id: string;
  name: string;
  room_no: string;
  monthly_tuition: number;
  sections: SectionItem[];
  enrolled_count: number;
}

interface StudentRecord {
  roll_no: string;
  name: string;
  grade: string;
  section: string;
  monthly_fee: number;
  primary_mobile: string;
  status: string;
}

interface TeacherRecord {
  id: string;
  full_name: string;
  class_teacher_incharge: string | null;
}

export default function ClassesPage() {
  // States
  const [classesList, setClassesList] = useState<ClassRecord[]>([]);
  const [allStudents, setAllStudents] = useState<StudentRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);

  // Active Selected Section per Class Card
  const [activeSectionCard, setActiveSectionCard] = useState<Record<string, string>>({});

  // Quick Inspector Modal State
  const [previewClass, setPreviewClass] = useState<ClassRecord | null>(null);
  const [previewSection, setPreviewSection] = useState<string>("");

  // Edit/Create Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRecord | null>(null);

  // Reassignment Confirmation Modal State
  const [reassignConfirmData, setReassignConfirmData] = useState<{
    teacherId: string;
    teacherName: string;
    oldClass: string;
    newClass: string;
    sectionsFormatted: SectionItem[];
  } | null>(null);

  // Form State
  const [className, setClassName] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [roomNo, setRoomNo] = useState("");
  const [monthlyTuition, setMonthlyTuition] = useState<number>(8500);
  const [sections, setSections] = useState<string[]>(["Section A", "Section B"]);
  const [newSectionInput, setNewSectionInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Fetch Students & Teachers Data
  useEffect(() => {
    const fetchData = async () => {
      try {
     
        if (!supabase) {
  console.error("Supabase client is not initialized.");
  return;
}
        
        const [studentsRes, teachersRes] = await Promise.all([
          supabase.from("students").select("roll_no, name, grade, section, monthly_fee, primary_mobile, status"),
          supabase.from("teachers").select("id, full_name, class_teacher_incharge"),
        ]);

        if (teachersRes.error) {
          console.error("Error fetching teachers:", teachersRes.error);
        } else if (teachersRes.data) {
          setTeachers(teachersRes.data);
        }

        if (studentsRes.error) {
          console.error("Error fetching students:", studentsRes.error);
        } else if (studentsRes.data) {
          setAllStudents(studentsRes.data);
          
          const classMap: Record<string, ClassRecord> = {};

          studentsRes.data.forEach((student) => {
            const grade = student.grade || "Unassigned";
            const sectionName = student.section || "Section A";

            if (!classMap[grade]) {
              classMap[grade] = {
                id: grade.toLowerCase().replace(/\s+/g, "-"),
                name: grade,
                room_no: "—",
                monthly_tuition: student.monthly_fee || 0,
                sections: [],
                enrolled_count: 0,
              };
            }

            let sec = classMap[grade].sections.find((s) => s.name === sectionName);
            if (!sec) {
              sec = { name: sectionName, enrolled: 0 };
              classMap[grade].sections.push(sec);
            }

            sec.enrolled = (sec.enrolled || 0) + 1;
            classMap[grade].enrolled_count += 1;
          });

          setClassesList(Object.values(classMap));
        }
      } catch (err) {
        console.error("Unexpected error during data fetch:", err);
      }
    };

    fetchData();
  }, []);

  const resetForm = () => {
    setClassName("");
    setSelectedTeacherId("");
    setRoomNo("");
    setMonthlyTuition(8500);
    setSections(["Section A", "Section B"]);
    setNewSectionInput("");
    setEditingClass(null);
  };

  const handleOpenAdd = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cls: ClassRecord) => {
    setEditingClass(cls);
    setClassName(cls.name);
    setRoomNo(cls.room_no);
    setMonthlyTuition(cls.monthly_tuition);
    setSections(cls.sections.map((s) => s.name));

    // Pre-fill currently assigned teacher for the main section of this class
    const defaultSection = cls.sections[0]?.name || "Section A";
    // Check using smart match helper
    const existingTeacher = getAssignedTeacherRecord(cls.name, defaultSection);
    setSelectedTeacherId(existingTeacher?.id || "");

    setNewSectionInput("");
    setIsModalOpen(true);
  };

  const handleAddSectionTag = () => {
    if (!newSectionInput.trim()) return;
    const clean = newSectionInput.trim();
    if (!sections.includes(clean)) {
      setSections([...sections, clean]);
    }
    setNewSectionInput("");
  };

  const handleRemoveSectionTag = (secName: string) => {
    if (sections.length <= 1) {
      alert("Har class me kam az kam aik section lazmi hona chahiye.");
      return;
    }
    setSections(sections.filter((s) => s !== secName));
  };

  const handleInitialSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim()) return;

    const sectionsFormatted: SectionItem[] = sections.map((s) => ({
      name: s,
      enrolled: editingClass ? editingClass.sections.find((es) => es.name === s)?.enrolled || 0 : 0,
    }));

    // Generate Standard Format to Save e.g. "Class 8 - Section A"
    const formattedClassName = className.toLowerCase().includes("class") ? className.trim() : `Class ${className.trim()}`;
    const defaultSectionName = sectionsFormatted[0]?.name || "Section A";
    const formattedSectionName = defaultSectionName.toLowerCase().includes("section") ? defaultSectionName : `Section ${defaultSectionName}`;
    
    const newAssignmentString = `${formattedClassName} - ${formattedSectionName}`;

    if (selectedTeacherId) {
      const selectedTeacher = teachers.find((t) => t.id === selectedTeacherId);
      
      // If teacher has a class assigned AND it's different from the current class being edited/created
      if (
        selectedTeacher &&
        selectedTeacher.class_teacher_incharge &&
        selectedTeacher.class_teacher_incharge !== newAssignmentString && 
        selectedTeacher.class_teacher_incharge !== `${className.trim()} - ${defaultSectionName}`
      ) {
        console.warn("Reassignment Conflict Detected:", {
          teacher: selectedTeacher.full_name,
          currentAssigned: selectedTeacher.class_teacher_incharge,
          newRequested: newAssignmentString
        });
        
        setReassignConfirmData({
          teacherId: selectedTeacher.id,
          teacherName: selectedTeacher.full_name,
          oldClass: selectedTeacher.class_teacher_incharge,
          newClass: newAssignmentString,
          sectionsFormatted,
        });
        return; 
      }
    }

    executeSave(selectedTeacherId, newAssignmentString, sectionsFormatted);
  };

  const executeSave = async (
    teacherIdToAssign: string,
    assignmentString: string,
    sectionsFormatted: SectionItem[]
  ) => {
    setIsSaving(true);

    if (!supabase) {
  console.error("Supabase client is not initialized.");
  return;
}

    if (teacherIdToAssign) {
      const { error } = await supabase
        .from("teachers")
        .update({ class_teacher_incharge: assignmentString })
        .eq("id", teacherIdToAssign);

      if (error) {
        console.error("Failed to update teacher incharge:", error);
      } else {
        setTeachers((prev) =>
          prev.map((t) => (t.id === teacherIdToAssign ? { ...t, class_teacher_incharge: assignmentString } : t))
        );
      }
    }

    if (editingClass) {
      setClassesList((prev) =>
        prev.map((item) =>
          item.id === editingClass.id
            ? {
                ...item,
                name: className.trim(),
                room_no: roomNo.trim() || "—",
                monthly_tuition: monthlyTuition,
                sections: sectionsFormatted,
              }
            : item
        )
      );
    } else {
      const slug = className.toLowerCase().replace(/\s+/g, "-");
      const newClass: ClassRecord = {
        id: slug || `cls-${Date.now()}`,
        name: className.trim(),
        room_no: roomNo.trim() || "—",
        monthly_tuition: monthlyTuition,
        sections: sectionsFormatted,
        enrolled_count: 0,
      };
      setClassesList((prev) => [newClass, ...prev]);
    }

    setIsSaving(false);
    setReassignConfirmData(null);
    setIsModalOpen(false);
    resetForm();
  };

  const handleDeleteClass = (id: string, name: string) => {
    if (confirm(`Kya aap "${name}" ko delete karna chahte hain?`)) {
      setClassesList((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleOpenSectionInspector = (cls: ClassRecord, sectionName: string) => {
    setPreviewClass(cls);
    setPreviewSection(sectionName);
  };

  // SMART MATCHER: Returns full teacher object if matched, or null
  const getAssignedTeacherRecord = (clsName: string, secName: string) => {
    // Generate variations to match what's in DB vs what's passed from students grade
    // Example cases: "Class 7 - Section B", "7 - B", "Class 7 - B"
    const cName = clsName.toString().trim();
    const sName = secName.toString().trim();
    
    const exactMatch = `${cName} - ${sName}`.toLowerCase();
    const variation1 = `class ${cName} - section ${sName}`.toLowerCase();
    const variation2 = `class ${cName} - ${sName}`.toLowerCase();
    const variation3 = `${cName} - section ${sName}`.toLowerCase();

    return teachers.find((t) => {
      if (!t.class_teacher_incharge) return false;
      const dbVal = t.class_teacher_incharge.toLowerCase().trim();
      return dbVal === exactMatch || dbVal === variation1 || dbVal === variation2 || dbVal === variation3;
    });
  };

  const getAssignedTeacherName = (clsName: string, secName: string) => {
    const teacher = getAssignedTeacherRecord(clsName, secName);
    return teacher ? teacher.full_name : "Not Assigned";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading
          eyebrow="Academic setup"
          title="Classes & sections"
          subtitle="Manage class structure, section assignments, and jump to detailed student rosters."
        />
        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 transition active:scale-95 cursor-pointer"
        >
          <Plus size={15} />
          <span>Add Class</span>
        </button>
      </div>

      {/* Classes Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {classesList.map((cls) => {
          const currentSectionName = activeSectionCard[cls.id] || cls.sections[0]?.name || "Section A";
          const sectionIncharge = getAssignedTeacherName(cls.name, currentSectionName);

          return (
            <div
              key={cls.id}
              className="group relative flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-teal-300 hover:shadow-md transition-all duration-150"
            >
              <div>
                {/* Card Top Icon & Actions */}
                <div className="flex items-start justify-between">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700 shadow-inner">
                    <GraduationCap size={21} />
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEdit(cls)}
                      title="Edit Class"
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-teal-50 hover:text-teal-700 transition cursor-pointer"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      onClick={() => handleDeleteClass(cls.id, cls.name)}
                      title="Delete Class"
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Class Title & Total Count */}
                <div className="mt-4 flex items-baseline justify-between">
                  <h2 className="font-bold text-slate-900 text-lg">{cls.name}</h2>
                  <span className="text-xs text-slate-500 font-medium">
                    Total: <b className="text-slate-800">{cls.enrolled_count} Pupils</b>
                  </span>
                </div>

                {/* DYNAMIC SECTION SELECTOR TABS */}
                <div className="mt-3">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-1.5">
                    Select Section View:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {cls.sections.map((sec) => {
                      const isSelected = sec.name === currentSectionName;
                      return (
                        <button
                          key={sec.name}
                          type="button"
                          onClick={() => setActiveSectionCard({ ...activeSectionCard, [cls.id]: sec.name })}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                            isSelected
                              ? "bg-teal-700 text-white shadow-xs"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          <span>{sec.name}</span>
                          <span
                            className={`text-[10px] rounded-full px-1.5 py-0.2 ${
                              isSelected ? "bg-white/25 text-white" : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {sec.enrolled || 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* DYNAMIC SECTION PARTICULARS BOX */}
                <div className="mt-4 rounded-xl bg-slate-50/80 border border-slate-200/80 p-3 space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-600">
                    <span className="text-slate-400 font-medium">Active Section:</span>
                    <span className="font-bold text-teal-900 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
                      {currentSectionName}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-slate-600">
                    <span className="text-slate-400 font-medium">Section Incharge:</span>
                    <span className="font-semibold text-slate-800">{sectionIncharge}</span>
                  </div>

                  <div className="flex justify-between items-center text-slate-600">
                    <span className="text-slate-400 font-medium">Classroom / Wing:</span>
                    <span className="font-mono text-slate-700 font-medium">{cls.room_no}</span>
                  </div>

                  <div className="flex justify-between items-center text-slate-600">
                    <span className="text-slate-400 font-medium">Monthly Fee:</span>
                    <span className="font-bold text-teal-800">PKR {cls.monthly_tuition.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* ACTION LINKS */}
              <div className="mt-5 border-t border-slate-100 pt-3 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => handleOpenSectionInspector(cls, currentSectionName)}
                  className="font-semibold text-slate-600 hover:text-teal-700 flex items-center gap-1 cursor-pointer"
                >
                  <span>Quick View</span>
                </button>

                <Link
                  href={`/admin/classes/${cls.id}?section=${encodeURIComponent(currentSectionName)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 border border-teal-200 px-3 py-1.5 font-bold text-teal-800 hover:bg-teal-700 hover:text-white transition shadow-2xs cursor-pointer"
                >
                  <span>Open Class Roster</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* QUICK SECTION INSPECTOR MODAL */}
      {previewClass && (
        <div
          role="dialog"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4 backdrop-blur-xs animate-in fade-in"
          onClick={() => setPreviewClass(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 transition-all max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold text-slate-900">{previewClass.name}</h3>
                  <span className="rounded-md bg-teal-50 border border-teal-200 px-2 py-0.5 text-xs font-bold text-teal-800">
                    {previewSection}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Room: {previewClass.room_no} - Incharge:{" "}
                  {getAssignedTeacherName(previewClass.name, previewSection)}
                </p>
              </div>
              <button
                onClick={() => setPreviewClass(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center gap-2 pt-4 pb-2 border-b border-slate-100 overflow-x-auto">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">
                Sections:
              </span>
              {previewClass.sections.map((s) => (
                <button
                  key={s.name}
                  onClick={() => setPreviewSection(s.name)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    previewSection === s.name
                      ? "bg-teal-700 text-white shadow-xs font-bold"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Enrolled Students in {previewSection} (Directory)
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
                {allStudents
                  .filter((s) => s.grade === previewClass.name && s.section === previewSection)
                  .map((std) => (
                    <div key={std.roll_no} className="flex items-center justify-between p-3 bg-white hover:bg-slate-50">
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                          {std.roll_no || "N/A"}
                        </span>
                        <span className="font-semibold text-slate-900">{std.name}</span>
                      </div>
                      <div className="flex items-center gap-4 text-slate-500">
                        <span>{std.primary_mobile || "No Contact"}</span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                          {std.status || "Active"}
                        </span>
                      </div>
                    </div>
                  ))}
                {allStudents.filter((s) => s.grade === previewClass.name && s.section === previewSection).length === 0 && (
                  <div className="p-4 text-center text-slate-500">
                    Is class me abhi koi student enrolled nahi hai.
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPreviewClass(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close Preview
              </button>

              <Link
                href={`/admin/classes/${previewClass.id}?section=${encodeURIComponent(previewSection)}`}
                className="px-4 py-2 rounded-xl bg-teal-700 text-xs font-bold text-white hover:bg-teal-800 transition flex items-center gap-1.5 shadow-sm"
              >
                <span>Go to Complete Roster Page</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT CLASS MODAL */}
      {isModalOpen && (
        <div
          role="dialog"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-xs"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 transition-all"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingClass ? `Edit ${editingClass.name}` : "Create New Class"}
                </h2>
                <p className="text-xs text-slate-500">
                  Configure class particulars, multiple sections, and incharge teacher.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleInitialSave} className="space-y-4 text-xs mt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Class / Grade Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Class 5"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-teal-700 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Room / Building Block
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Room 104"
                    value={roomNo}
                    onChange={(e) => setRoomNo(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-teal-700 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Class Incharge Teacher
                  </label>
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => setSelectedTeacherId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-teal-700 focus:bg-white appearance-none"
                  >
                    <option value="">Select Incharge Teacher...</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name} {t.class_teacher_incharge ? `(${t.class_teacher_incharge})` : "(Unassigned)"}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Standard Monthly Tuition (PKR)
                  </label>
                  <input
                    type="number"
                    value={monthlyTuition}
                    onChange={(e) => setMonthlyTuition(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-teal-900 outline-none focus:border-teal-700 focus:bg-white"
                  />
                </div>
              </div>

              {/* Sections Multi-Tag Manager */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Layers size={14} className="text-teal-700" />
                    Class Sections ({sections.length})
                  </span>
                  <span className="text-[10px] text-slate-400">Add or remove section wings</span>
                </div>

                <div className="flex items-center gap-2 mb-3">
                  <input
                    type="text"
                    placeholder="e.g. Section C"
                    value={newSectionInput}
                    onChange={(e) => setNewSectionInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddSectionTag();
                      }
                    }}
                    className="h-9 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-teal-700"
                  />
                  <button
                    type="button"
                    onClick={handleAddSectionTag}
                    className="h-9 px-3 rounded-xl bg-teal-700 text-white font-bold text-xs hover:bg-teal-800 transition cursor-pointer"
                  >
                    + Add Section
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {sections.map((sec) => (
                    <span
                      key={sec}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3 py-1 text-xs font-bold text-teal-900 shadow-2xs"
                    >
                      <span>{sec}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSectionTag(sec)}
                        className="text-slate-400 hover:text-rose-600 transition cursor-pointer"
                        title="Remove Section"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-teal-800 transition active:scale-95 cursor-pointer flex items-center gap-1.5 disabled:opacity-70"
                >
                  {isSaving ? (
                    <span>Saving...</span>
                  ) : (
                    <>
                      <Check size={14} />
                      <span>{editingClass ? "Save Changes" : "Save Class Structure"}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REASSIGNMENT CONFIRMATION MODAL */}
      {reassignConfirmData && (
        <div
          role="dialog"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-4 backdrop-blur-sm animate-in fade-in"
          style={{ zIndex: 100 }}
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-500">
              <AlertTriangle size={28} />
            </div>
            <h3 className="mb-2 text-lg font-bold text-slate-900">Confirm Reassignment</h3>
            <p className="text-sm text-slate-600 mb-6">
              <b className="text-slate-800">{reassignConfirmData.teacherName}</b> is currently assigned as the Incharge for{" "}
              <span className="font-semibold text-rose-600 bg-rose-50 px-1 rounded">{reassignConfirmData.oldClass}</span>. 
              <br/><br/>
              Are you sure you want to reassign them to <span className="font-semibold text-teal-700 bg-teal-50 px-1 rounded">{reassignConfirmData.newClass}</span>?
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setReassignConfirmData(null)}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeSave(
                  reassignConfirmData.teacherId,
                  reassignConfirmData.newClass,
                  reassignConfirmData.sectionsFormatted
                )}
                className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-amber-600 transition active:scale-95 cursor-pointer"
              >
                Yes, Reassign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}