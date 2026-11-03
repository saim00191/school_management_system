"use client";

import { useState, useRef, useEffect } from "react";
import { 
  Megaphone, 
  Trash2, 
  X, 
  Paperclip, 
  Upload, 
  Pin, 
  FileText, 
  ExternalLink, 
  ChevronDown, 
  Check, 
  BellRing,
  Pencil,
  Loader2,
  AlertTriangle,
  Inbox
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = (supabaseUrl && supabaseAnonKey) 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null;

interface AttachmentFile {
  id: string;
  name: string;
  size: string;
  file?: File;
  url?: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  audience: string[];
  category: string[];
  date: string;
  description: string;
  isPinned?: boolean;
  attachments?: AttachmentFile[];
}

interface DatabaseNoticeRecord {
  id: string;
  title: string;
  audience: string[] | string;
  category: string[] | string;
  created_at?: string;
  description?: string;
  is_pinned?: boolean;
  attachments?: AttachmentFile[];
}

interface DatabaseError {
  message: string;
}

const PRESET_AUDIENCES = [
  "All",
  "Students",
  "Teachers Only",
  "Parents & Students",
  "Fee Defaulters",
  "Suspended Students",
  "Transport / Bus Users",
  "Hostel Boarders",
  "Staff & Admin",
  "Other",
];

const PRESET_CATEGORIES = [
  "General",
  "Examination",
  "Fee & Accounts",
  "Disciplinary",
  "Holidays",
  "Events & Sports",
  "Academic",
  "Other",
];

export default function NoticesPage() {
  const [items, setItems] = useState<NoticeItem[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);

  // Modal State
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingItem, setEditingItem] = useState<NoticeItem | null>(null);

  // Delete Confirmation State
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Success Notification Animation State
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [publishedAudienceText, setPublishedAudienceText] = useState("");

  // Form State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedAudiences, setSelectedAudiences] = useState<string[]>(["All"]);
  const [customAudience, setCustomAudience] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>(["General"]);
  const [customCategory, setCustomCategory] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  
  // Dropdown Open States
  const [isAudienceDropdownOpen, setIsAudienceDropdownOpen] = useState(false);
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const audienceRef = useRef<HTMLDivElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);

  // Attachments State
  const [hasAttachments, setHasAttachments] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentFile[]>([]);

  // Fetch notices directly from Supabase
  const loadNotices = async () => {
    if (!supabase) {
      setIsLoadingList(false);
      return;
    }
    try {
      setIsLoadingList(true);
      const { data, error } = await supabase
        .from("notices")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (data) {
        const typedData = data as DatabaseNoticeRecord[];
        const mapped: NoticeItem[] = typedData.map((n) => ({
          id: n.id,
          title: n.title,
          audience: Array.isArray(n.audience) ? n.audience : [n.audience],
          category: Array.isArray(n.category) ? n.category : [n.category],
          date: n.created_at
            ? new Date(n.created_at).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : new Date().toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              }),
          description: n.description || "",
          isPinned: !!n.is_pinned,
          attachments: Array.isArray(n.attachments) ? n.attachments : [],
        }));
        setItems(mapped);
      }
    } catch (err: unknown) {
      const errObj = err as DatabaseError;
      console.error("Error fetching notices:", errObj.message);
    } finally {
      setIsLoadingList(false);
    }
  };

  useEffect(() => {
    loadNotices();
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (audienceRef.current && !audienceRef.current.contains(event.target as Node)) {
        setIsAudienceDropdownOpen(false);
      }
      if (categoryRef.current && !categoryRef.current.contains(event.target as Node)) {
        setIsCategoryDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const filesArray = Array.from(e.target.files);

    const newAttachments: AttachmentFile[] = filesArray.map((file) => ({
      id: Math.random().toString(36).substring(2, 9),
      name: file.name,
      size: `${(file.size / 1024).toFixed(1)} KB`,
      file,
    }));

    setAttachments((prev) => [...prev, ...newAttachments]);
  };

  const removeAttachment = (fileId: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== fileId));
  };

  const handleOpenAttachment = (file: AttachmentFile) => {
    if (file.url) {
      window.open(file.url, "_blank", "noopener,noreferrer");
    } else if (file.file) {
      const tempUrl = URL.createObjectURL(file.file);
      window.open(tempUrl, "_blank", "noopener,noreferrer");
    }
  };

  // Open Edit Modal with prefilled state
  const handleStartEdit = (item: NoticeItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description);
    
    // Audience split
    const presetAuds = item.audience.filter((a) => PRESET_AUDIENCES.includes(a));
    const otherAuds = item.audience.filter((a) => !PRESET_AUDIENCES.includes(a));
    if (otherAuds.length > 0) {
      setSelectedAudiences([...presetAuds, "Other"]);
      setCustomAudience(otherAuds[0]);
    } else {
      setSelectedAudiences(item.audience.length > 0 ? item.audience : ["All"]);
      setCustomAudience("");
    }

    // Category split
    const presetCats = item.category.filter((c) => PRESET_CATEGORIES.includes(c));
    const otherCats = item.category.filter((c) => !PRESET_CATEGORIES.includes(c));
    if (otherCats.length > 0) {
      setSelectedCategories([...presetCats, "Other"]);
      setCustomCategory(otherCats[0]);
    } else {
      setSelectedCategories(item.category.length > 0 ? item.category : ["General"]);
      setCustomCategory("");
    }

    setIsPinned(!!item.isPinned);
    if (item.attachments && item.attachments.length > 0) {
      setHasAttachments(true);
      setAttachments(item.attachments);
    } else {
      setHasAttachments(false);
      setAttachments([]);
    }

    setIsOpen(true);
  };

  // Confirm and Execute Delete
  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    setIsDeleting(true);
    if (supabase) {
      try {
        await supabase.from("notices").delete().eq("id", deleteTargetId);
      } catch (err: unknown) {
        const errObj = err as DatabaseError;
        console.error("Error deleting from database:", errObj.message);
      }
    }
    setItems((prev) => prev.filter((x) => x.id !== deleteTargetId));
    setIsDeleting(false);
    setDeleteTargetId(null);
  };

  const toggleAudience = (aud: string) => {
    if (aud === "All") {
      setSelectedAudiences(["All"]);
      return;
    }

    let updated = selectedAudiences.filter((item) => item !== "All");
    if (updated.includes(aud)) {
      updated = updated.filter((item) => item !== aud);
    } else {
      updated.push(aud);
    }

    if (updated.length === 0) updated = ["All"];
    setSelectedAudiences(updated);
  };

  const toggleCategory = (cat: string) => {
    let updated = [...selectedCategories];
    if (updated.includes(cat)) {
      updated = updated.filter((item) => item !== cat);
    } else {
      updated.push(cat);
    }
    if (updated.length === 0) updated = ["General"];
    setSelectedCategories(updated);
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setSelectedAudiences(["All"]);
    setCustomAudience("");
    setSelectedCategories(["General"]);
    setCustomCategory("");
    setIsPinned(false);
    setHasAttachments(false);
    setAttachments([]);
    setIsAudienceDropdownOpen(false);
    setIsCategoryDropdownOpen(false);
    setEditingItem(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;

    setIsSubmitting(true);

    const finalAudiences = selectedAudiences.map((aud) => {
      if (aud === "Other") return customAudience.trim() || "Other";
      return aud;
    });

    const finalCategories = selectedCategories.map((cat) => {
      if (cat === "Other") return customCategory.trim() || "Other";
      return cat;
    });

    // 1. Upload files to Supabase Storage if present
    const storedAttachments: AttachmentFile[] = [];
    if (hasAttachments && attachments.length > 0) {
      for (const att of attachments) {
        if (att.file && supabase) {
          try {
            const cleanFileName = att.name.replace(/[^a-zA-Z0-9.-]/g, "_");
            const filePath = `notices/${Date.now()}_${cleanFileName}`;
            
            const { error: uploadError } = await supabase.storage
              .from("notice-attachments")
              .upload(filePath, att.file, {
                cacheControl: "3600",
                upsert: true,
              });

            if (!uploadError) {
              const { data: publicUrlData } = supabase.storage
                .from("notice-attachments")
                .getPublicUrl(filePath);

              storedAttachments.push({
                id: att.id,
                name: att.name,
                size: att.size,
                url: publicUrlData.publicUrl,
              });
              continue;
            } else {
              console.error("Storage upload error:", uploadError.message);
              alert(`Storage issue: ${uploadError.message}. Make sure 'notice-attachments' bucket exists in Supabase Storage.`);
            }
          } catch (storageErr: unknown) {
            const storageErrObj = storageErr as DatabaseError;
            console.error("Storage upload exception:", storageErrObj.message);
          }
        } else {
          storedAttachments.push(att);
        }
      }
    }

    const payload = {
      title: title.trim(),
      audience: finalAudiences,
      category: finalCategories,
      description: description.trim() || "Important circular. Please review the notice for complete details.",
      is_pinned: isPinned,
      attachments: hasAttachments ? storedAttachments : [],
    };

    try {
      if (editingItem) {
        // UPDATE Existing
        if (supabase) {
          await supabase.from("notices").update(payload).eq("id", editingItem.id);
        }
        setItems((prev) =>
          prev.map((item) =>
            item.id === editingItem.id
              ? {
                  ...item,
                  ...payload,
                  isPinned: payload.is_pinned,
                }
              : item
          )
        );
        setToastMessage("Notice Updated Successfully!");
      } else {
        // INSERT New
        let generatedId = Date.now().toString();
        if (supabase) {
          const { data, error } = await supabase
            .from("notices")
            .insert([payload])
            .select()
            .single();

          if (error) throw error;
          const typedData = data as DatabaseNoticeRecord;
          if (typedData?.id) generatedId = typedData.id;
        }

        const newNotice: NoticeItem = {
          id: generatedId,
          title: payload.title,
          audience: payload.audience,
          category: payload.category,
          date: new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          description: payload.description,
          isPinned: payload.is_pinned,
          attachments: payload.attachments,
        };

        setItems((prev) => [newNotice, ...prev]);
        setToastMessage("Notification Published!");
      }

      setPublishedAudienceText(finalAudiences.join(", "));
      setShowSuccessToast(true);
      setTimeout(() => setShowSuccessToast(false), 4500);

      resetForm();
      setIsOpen(false);
    } catch (err: unknown) {
      const errObj = err as DatabaseError;
      console.error("Failed to save notice:", errObj);
      alert(errObj.message || "Failed to save notice");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen space-y-6 bg-[#f8fafc] text-[#0f172a] p-1 relative">
      <style jsx global>{`
        @keyframes strokeDraw {
          0% {
            stroke-dashoffset: 48;
          }
          100% {
            stroke-dashoffset: 0;
          }
        }
        @keyframes circleScale {
          0% {
            transform: scale(0.4);
            opacity: 0;
          }
          60% {
            transform: scale(1.15);
          }
          100% {
            transform: scale(1);
          }
        }
        @keyframes slideDownFade {
          0% {
            transform: translate(-50%, -20px) scale(0.95);
            opacity: 0;
          }
          100% {
            transform: translate(-50%, 0) scale(1);
            opacity: 1;
          }
        }
        @keyframes toastProgress {
          0% {
            width: 100%;
          }
          100% {
            width: 0%;
          }
        }
        .animate-circle-pop {
          animation: circleScale 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        .animate-tick-draw {
          stroke-dasharray: 48;
          stroke-dashoffset: 48;
          animation: strokeDraw 0.45s 0.25s ease-out forwards;
        }
        .animate-toast-in {
          animation: slideDownFade 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-progress-bar {
          animation: toastProgress 4.5s linear forwards;
        }
      `}</style>

      {/* FULLY ANIMATED SUCCESS TOAST */}
      {showSuccessToast && (
        <div className="fixed top-6 left-1/2 z-50 animate-toast-in -translate-x-1/2 w-full max-w-md px-4 pointer-events-auto">
          <div className="relative overflow-hidden rounded-2xl border border-teal-200/80 bg-white p-4 shadow-2xl ring-1 ring-black/5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-500 animate-circle-pop shadow-md shadow-teal-500/25">
                <svg
                  className="h-6 w-6 text-white"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline
                    points="20 6 9 17 4 12"
                    className="animate-tick-draw"
                  />
                </svg>
              </div>

              <div>
                <h4 className="text-sm font-bold tracking-tight text-[#0f172a] flex items-center gap-1.5">
                  {toastMessage}
                  <span className="inline-block h-2 w-2 rounded-full bg-teal-500 animate-ping" />
                </h4>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                  Dispatched instantly to:{" "}
                  <span className="font-semibold text-[#0f766e]">
                    {publishedAudienceText}
                  </span>
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowSuccessToast(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition shrink-0"
              aria-label="Close"
            >
              <X size={16} />
            </button>

            <div className="absolute bottom-0 left-0 h-1 bg-[#0f766e] animate-progress-bar rounded-b-2xl" />
          </div>
        </div>
      )}

      {/* Top Heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0f766e]">
            Communications
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-[#0f172a]">Notice board</h1>
          <p className="text-sm text-slate-500">
            Publish clear circulars for families and staff.
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setIsOpen(true);
          }}
          className="inline-flex items-center justify-center rounded-xl bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#115e59] focus:outline-none focus:ring-2 focus:ring-[#0f766e] focus:ring-offset-2"
        >
          Create notice
        </button>
      </div>

      {/* Main Content Area */}
      {isLoadingList ? (
        <div className="flex flex-col items-center justify-center py-24 text-slate-400">
          <Loader2 size={32} className="animate-spin text-[#0f766e] mb-3" />
          <p className="text-sm">Loading notices from database...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#e2e8f0] bg-white py-20 px-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-[#0f766e] mb-4">
            <Inbox size={28} />
          </div>
          <h3 className="text-base font-semibold text-[#0f172a]">No record to show</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm">
            There are no notices published yet. Click "Create notice" above to post your first announcement.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article
              className="group relative flex flex-col justify-between rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm transition hover:shadow-md"
              key={item.id}
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-[#0f766e]">
                      <Megaphone size={19} />
                    </div>
                    {item.isPinned && (
                      <span className="flex items-center gap-1 rounded-md bg-teal-100/70 px-2 py-0.5 text-xs font-medium text-[#0f766e]">
                        <Pin size={12} className="rotate-45" /> Pinned
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleStartEdit(item)}
                      aria-label={`Edit ${item.title}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-teal-50 hover:text-[#0f766e]"
                      title="Edit notice"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => setDeleteTargetId(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      title="Delete notice"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <h2 className="mt-4 font-semibold text-[#0f172a] line-clamp-2">{item.title}</h2>
                
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {item.audience.map((aud, idx) => (
                    <span key={idx} className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {aud}
                    </span>
                  ))}
                  {item.category.map((cat, idx) => (
                    <span key={idx} className="inline-flex items-center rounded-lg bg-teal-50 px-2 py-0.5 text-xs font-medium text-[#0f766e]">
                      {cat}
                    </span>
                  ))}
                  <span className="ml-auto text-xs text-slate-400">{item.date}</span>
                </div>

                <div className="relative mt-3 group/desc">
                  <p className="line-clamp-3 text-sm leading-6 text-slate-600 cursor-help">
                    {item.description}
                  </p>

                  {item.description.length > 120 && (
                    <div className="pointer-events-none absolute bottom-full left-0 z-30 mb-2 hidden w-full rounded-xl border border-[#e2e8f0] bg-[#0f172a] p-3 text-xs leading-5 text-white shadow-xl group-hover/desc:block transition-all duration-200">
                      <div className="font-semibold text-teal-300 mb-1">Full Description</div>
                      <p className="whitespace-pre-wrap">{item.description}</p>
                      <div className="absolute left-6 top-full h-0 w-0 border-x-4 border-x-transparent border-t-4 border-t-[#0f172a]" />
                    </div>
                  )}
                </div>
              </div>

              {item.attachments && item.attachments.length > 0 && (
                <div className="mt-4 border-t border-[#e2e8f0] pt-3">
                  <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    <span>Attachments ({item.attachments.length})</span>
                    {item.attachments.length > 2 && (
                      <span className="text-[10px] text-teal-600 font-semibold lowercase">scrollable</span>
                    )}
                  </div>

                  <div
                    className={`mt-2 flex flex-col gap-1.5 ${
                      item.attachments.length > 2
                        ? "max-h-[76px] overflow-y-auto pr-1"
                        : ""
                    }`}
                  >
                    {item.attachments.map((file) => (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => handleOpenAttachment(file)}
                        title="Click to view/open attachment"
                        className="group/btn flex items-center justify-between rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs text-slate-700 transition hover:border-teal-300 hover:bg-teal-50/50 hover:text-[#0f766e]"
                      >
                        <div className="flex items-center gap-1.5 overflow-hidden">
                          <Paperclip size={12} className="text-[#0f766e] shrink-0" />
                          <span className="truncate text-left font-medium max-w-[190px]">
                            {file.name}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            ({file.size})
                          </span>
                        </div>
                        <ExternalLink size={12} className="opacity-0 group-hover/btn:opacity-100 text-[#0f766e] transition shrink-0 ml-1" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-sm rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-2xl transition-all">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#0f172a]">Delete Notice?</h3>
                <p className="text-xs text-slate-500">This action cannot be undone.</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-600 leading-relaxed">
              Are you sure you want to permanently remove this notice circular from the notice board?
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTargetId(null)}
                className="rounded-xl border border-[#e2e8f0] px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700"
              >
                {isDeleting && <Loader2 size={13} className="animate-spin" />}
                <span>{isDeleting ? "Deleting..." : "Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULLY RESPONSIVE CREATE / EDIT NOTICE MODAL */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-3 sm:p-5 backdrop-blur-sm">
          <div className="relative flex w-full max-w-xl max-h-[92vh] sm:max-h-[88vh] flex-col rounded-2xl border border-[#e2e8f0] bg-white shadow-2xl transition-all">
            {/* Sticky Modal Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#e2e8f0] px-5 py-4">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-[#0f172a]">
                  {editingItem ? "Edit Notice" : "Create New Notice"}
                </h3>
                <p className="text-xs text-slate-500">
                  Targeted audiences will automatically receive instant alerts.
                </p>
              </div>
              <button
                onClick={() => {
                  setIsOpen(false);
                  resetForm();
                }}
                disabled={isSubmitting}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 overscroll-contain">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0f172a]">
                    Notice Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Mid-Term Examination Schedule"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl border border-[#e2e8f0] px-3.5 py-2 text-sm text-[#0f172a] placeholder-slate-400 focus:border-[#0f766e] focus:outline-none focus:ring-1 focus:ring-[#0f766e]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {/* 1. Audience Multi-Select Dropdown */}
                  <div className="relative" ref={audienceRef}>
                    <label className="mb-1 block text-xs font-semibold text-[#0f172a]">
                      Audience Targets ({selectedAudiences.length})
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAudienceDropdownOpen(!isAudienceDropdownOpen);
                        setIsCategoryDropdownOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-left text-sm text-[#0f172a] hover:border-teal-400 focus:border-[#0f766e] focus:outline-none focus:ring-1 focus:ring-[#0f766e]"
                    >
                      <span className="truncate">
                        {selectedAudiences.length === 1 && selectedAudiences[0] === "All"
                          ? "Broadcast to All"
                          : selectedAudiences.join(", ")}
                      </span>
                      <ChevronDown size={16} className={`text-slate-400 transition ${isAudienceDropdownOpen ? "rotate-180" : ""}`} />
                    </button>

                    {isAudienceDropdownOpen && (
                      <div className="absolute left-0 top-full z-40 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-[#e2e8f0] bg-white p-1.5 shadow-lg">
                        {PRESET_AUDIENCES.map((aud) => {
                          const isSelected = selectedAudiences.includes(aud);
                          return (
                            <div
                              key={aud}
                              onClick={() => toggleAudience(aud)}
                              className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-slate-700 transition hover:bg-teal-50 hover:text-[#0f766e]"
                            >
                              <span className="font-medium">{aud}</span>
                              <div
                                className={`flex h-4 w-4 items-center justify-center rounded border transition ${
                                  isSelected
                                    ? "border-[#0f766e] bg-[#0f766e] text-white"
                                    : "border-slate-300 bg-white"
                                }`}
                              >
                                {isSelected && <Check size={12} strokeWidth={3} />}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {selectedAudiences.includes("Other") && (
                      <input
                        type="text"
                        required
                        placeholder="Specify custom audience..."
                        value={customAudience}
                        onChange={(e) => setCustomAudience(e.target.value)}
                        className="mt-2 w-full rounded-xl border border-teal-300 bg-teal-50/30 px-3.5 py-1.5 text-sm text-[#0f172a] placeholder-slate-400 focus:border-[#0f766e] focus:outline-none focus:ring-1 focus:ring-[#0f766e]"
                      />
                    )}
                  </div>

                  {/* 2. Category Multi-Select Dropdown */}
                  <div className="relative" ref={categoryRef}>
                    <label className="mb-1 block text-xs font-semibold text-[#0f172a]">
                      Categories ({selectedCategories.length})
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCategoryDropdownOpen(!isCategoryDropdownOpen);
                        setIsAudienceDropdownOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-left text-sm text-[#0f172a] hover:border-teal-400 focus:border-[#0f766e] focus:outline-none focus:ring-1 focus:ring-[#0f766e]"
                    >
                      <span className="truncate">{selectedCategories.join(", ")}</span>
                      <ChevronDown size={16} className={`text-slate-400 transition ${isCategoryDropdownOpen ? "rotate-180" : ""}`} />
                    </button>

                    {isCategoryDropdownOpen && (
                      <div className="absolute left-0 top-full z-40 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-[#e2e8f0] bg-white p-1.5 shadow-lg">
                        {PRESET_CATEGORIES.map((cat) => {
                          const isSelected = selectedCategories.includes(cat);
                          return (
                            <div
                              key={cat}
                              onClick={() => toggleCategory(cat)}
                              className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs text-slate-700 transition hover:bg-teal-50 hover:text-[#0f766e]"
                            >
                              <span className="font-medium">{cat}</span>
                              <div
                                className={`flex h-4 w-4 items-center justify-center rounded border transition ${
                                  isSelected
                                    ? "border-[#0f766e] bg-[#0f766e] text-white"
                                    : "border-slate-300 bg-white"
                                }`}
                              >
                                {isSelected && <Check size={12} strokeWidth={3} />}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {selectedCategories.includes("Other") && (
                      <input
                        type="text"
                        required
                        placeholder="Specify custom category..."
                        value={customCategory}
                        onChange={(e) => setCustomCategory(e.target.value)}
                        className="mt-2 w-full rounded-xl border border-teal-300 bg-teal-50/30 px-3.5 py-1.5 text-sm text-[#0f172a] placeholder-slate-400 focus:border-[#0f766e] focus:outline-none focus:ring-1 focus:ring-[#0f766e]"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0f172a]">
                    Description / Content
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Provide circular details..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-xl border border-[#e2e8f0] px-3.5 py-2 text-sm text-[#0f172a] placeholder-slate-400 focus:border-[#0f766e] focus:outline-none focus:ring-1 focus:ring-[#0f766e]"
                  />
                </div>

                {/* Attachment Checkbox & Uploader */}
                <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={hasAttachments}
                      onChange={(e) => {
                        setHasAttachments(e.target.checked);
                        if (!e.target.checked) setAttachments([]);
                      }}
                      className="h-4 w-4 rounded border-[#e2e8f0] text-[#0f766e] focus:ring-[#0f766e]"
                    />
                    <span className="text-xs font-semibold text-[#0f172a]">
                      Include attachments / files
                    </span>
                  </label>

                  {hasAttachments && (
                    <div className="mt-3 space-y-3">
                      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-teal-300 bg-teal-50/30 p-4 transition hover:bg-teal-50/50">
                        <Upload size={20} className="text-[#0f766e]" />
                        <span className="mt-1 text-xs font-medium text-[#0f172a]">
                          Upload one or multiple files
                        </span>
                        <span className="text-[11px] text-slate-400">
                          PDF, DOCX, PNG, JPG (Multiple items allowed)
                        </span>
                        <input
                          type="file"
                          multiple
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>

                      {attachments.length > 0 && (
                        <div className="max-h-32 space-y-1.5 overflow-y-auto pr-1">
                          {attachments.map((file) => (
                            <div
                              key={file.id}
                              className="flex items-center justify-between rounded-lg border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs text-slate-700"
                            >
                              <div className="flex items-center gap-2 overflow-hidden">
                                <FileText size={14} className="text-[#0f766e] shrink-0" />
                                <span className="truncate">{file.name}</span>
                                <span className="text-[10px] text-slate-400 shrink-0">
                                  ({file.size})
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeAttachment(file.id)}
                                className="text-slate-400 hover:text-rose-500"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Pin notice checkbox */}
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="h-4 w-4 rounded border-[#e2e8f0] text-[#0f766e] focus:ring-[#0f766e]"
                  />
                  <span className="text-xs font-medium text-slate-600">
                    Pin this notice to top of the board
                  </span>
                </label>
              </div>

              {/* Sticky Action Footer */}
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#e2e8f0] bg-white px-5 py-3.5">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setIsOpen(false);
                    resetForm();
                  }}
                  className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#115e59] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Saving & Uploading...</span>
                    </>
                  ) : (
                    <>
                      <BellRing size={13} />
                      <span>{editingItem ? "Update Notice" : "Publish & Notify"}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}