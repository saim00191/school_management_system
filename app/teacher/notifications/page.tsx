'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Bell,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Paperclip,
  Pin,
  RefreshCw,
  Search,
} from 'lucide-react'
import { Card, PageHeader, Pill } from '@/components/teacher-portal/shell'
import { supabase } from '@/lib/supabase'

export interface NoticeAttachment {
  name?: string
  fileName?: string
  url?: string
  fileUrl?: string
  size?: string
}

export interface NoticeItem {
  id: string
  title: string
  description: string
  audience: string[] | string | null
  category: string[] | string | null
  is_pinned: boolean
  attachments: NoticeAttachment[] | null
  created_at: string
}

export default function TeacherNotificationsPage() {
  const [notices, setNotices] = useState<NoticeItem[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('All')

  // Check if notice is meant for Teachers
  const isForTeacher = (audience: unknown): boolean => {
    if (!audience) return true

    let audienceList: string[] = []
    if (Array.isArray(audience)) {
      audienceList = audience.map((a) => String(a).toLowerCase())
    } else if (typeof audience === 'string') {
      audienceList = audience
        .toLowerCase()
        .replace(/[{}"']/g, '')
        .split(',')
        .map((s) => s.trim())
    }

    if (audienceList.length === 0) return true

    // Matches 'Teachers Only', 'Teacher', 'Teachers', 'Faculty', 'Staff', or 'All'
    return audienceList.some(
      (item) =>
        item.includes('teacher') ||
        item.includes('faculty') ||
        item.includes('staff') ||
        item.includes('all')
    )
  }

  // Parse categories safely
  const parseCategories = (cat: unknown): string[] => {
    if (!cat) return []
    if (Array.isArray(cat)) return cat.map((c) => String(c).trim())
    if (typeof cat === 'string') {
      return cat
        .replace(/[{}"']/g, '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
    }
    return []
  }

  const fetchTeacherNotices = async () => {
    setLoading(true)
    setFetchError(null)

    try {
      const { data, error } = await supabase
        .from('notices')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })

      if (error) throw error

      const rawData = data || []
      const visibleToTeachers = rawData.filter((notice) => isForTeacher(notice.audience))

      setNotices(visibleToTeachers)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch notices.'
      setFetchError(msg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTeacherNotices()
  }, [])

  const formatNoticeDate = (dateStr: string) => {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(new Date(dateStr))
    } catch {
      return dateStr
    }
  }

  const availableCategories = useMemo(() => {
    const set = new Set<string>()
    notices.forEach((n) => {
      parseCategories(n.category).forEach((c) => set.add(c))
    })
    return ['All', ...Array.from(set)]
  }, [notices])

  const filteredNotices = useMemo(() => {
    return notices.filter((item) => {
      const matchSearch =
        (item.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.description || '').toLowerCase().includes(searchQuery.toLowerCase())

      const cats = parseCategories(item.category).map((c) => c.toLowerCase())
      const matchCategory =
        selectedCategory === 'All' || cats.includes(selectedCategory.toLowerCase())

      return matchSearch && matchCategory
    })
  }, [notices, searchQuery, selectedCategory])

  return (
    <>
      <PageHeader
        title="Official Circulars & Notices"
        eyebrow="Faculty Communications"
        description="Official school announcements, academic schedules, administrative guidelines, and attached documents."
        action={
          <button
            onClick={fetchTeacherNotices}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-800 shadow-xs transition cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh Feed
          </button>
        }
      />

      {fetchError && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <div className="flex items-center gap-2 font-bold mb-1 text-rose-900">
            <AlertCircle size={16} />
            <span>Database Error:</span>
          </div>
          <p>{fetchError}</p>
        </div>
      )}

      {/* FILTER & SEARCH */}
      <Card className="mb-6 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-2.5 text-slate-400" size={15} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search circular title or content..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-teal-500 shadow-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {availableCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* FEED */}
      {loading ? (
        <Card className="p-16 text-center text-slate-400">
          <Loader2 size={32} className="mx-auto mb-2 animate-spin text-teal-700" />
          <p className="text-xs font-medium">Loading notices from database...</p>
        </Card>
      ) : filteredNotices.length > 0 ? (
        <div className="space-y-4">
          {filteredNotices.map((notice) => {
            const hasAttachments =
              Array.isArray(notice.attachments) && notice.attachments.length > 0
            const categories = parseCategories(notice.category)

            return (
              <Card
                key={notice.id}
                className={`p-6 transition-all border ${
                  notice.is_pinned
                    ? 'border-amber-300/80 bg-gradient-to-r from-amber-50/30 via-white to-white shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {notice.is_pinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 border border-amber-200">
                          <Pin size={11} className="fill-amber-900 rotate-45" /> Pinned
                        </span>
                      )}

                      {categories.map((cat, i) => (
                        <Pill key={i} tone="slate">
                          {cat}
                        </Pill>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                      <Clock size={12} />
                      <span>{formatNoticeDate(notice.created_at)}</span>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {notice.title}
                  </h3>
                  
                  {notice.description && (
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                      {notice.description}
                    </p>
                  )}

                  {/* Attachments */}
                  {hasAttachments && (
                    <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                        <Paperclip size={13} className="text-teal-700" /> Attached Reference Documents
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {notice.attachments!.map((att, idx) => {
                          const fileName = att.name || att.fileName || `Attachment_${idx + 1}`
                          const fileUrl = att.url || att.fileUrl || '#'

                          return (
                            <a
                              key={idx}
                              href={fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-800 shadow-xs transition"
                            >
                              <FileText size={14} className="text-teal-700 shrink-0" />
                              <span className="truncate max-w-[220px]">{fileName}</span>
                              {att.size && (
                                <span className="text-[10px] text-slate-400">({att.size})</span>
                              )}
                              <ExternalLink size={12} className="text-slate-400" />
                            </a>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card className="p-16 text-center text-slate-400">
          <Bell size={36} className="mx-auto mb-2 text-slate-300" />
          <p className="text-sm font-semibold text-slate-700">No circulars found</p>
          <p className="text-xs mt-0.5">
            There are currently no active notices matching your filter.
          </p>
        </Card>
      )}
    </>
  )
}