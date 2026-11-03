'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  FileCheck,
  Layers,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wallet,
  X,
  Calendar,
  CreditCard,
  Check,
} from 'lucide-react'
import { Card, PageHeader, Pill } from '@/components/teacher-portal/shell'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const ALL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

interface TeacherItem {
  id: string
  emp_code: string
  full_name: string
  assigned_department: string
  monthly_salary: number
  bank_name: string
  iban: string
  modalSelected?: boolean
}

 interface PayrollRecordItem {
  id: string
  teacher_id: string
  record_code: string
  month: string
  year: number
  base_salary: number
  total_deductions: number
  net_salary: number
  status: string
  payment_date: string
  payment_method: string
  sender_bank: string
  sender_account_title: string
  sender_iban: string
  sender_branch: string
  receiver_bank: string
  receiver_account_title: string
  receiver_iban: string
  receiver_branch: string
  deductions_list?: Array<{
    id: string
    title: string
    amount: number
    reason: string
  }>
  payment_proof?: string | null
  created_at?: string
}

interface TeacherDatabaseRow {
        id: string
        emp_code: string
        full_name: string
        assigned_department: string
        monthly_salary?: number | string
        bank_name: string
        iban: string
        [key: string]: unknown
      }

export default function BulkTeacherPaymentGenerationsPage() {
  const [loading, setLoading] = useState<boolean>(true)
  const [teachers, setTeachers] = useState<TeacherItem[]>([])
 

const [existingPayrolls, setExistingPayrolls] = useState<PayrollRecordItem[]>([])

  const [searchQuery, setSearchQuery] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [successAnimation, setSuccessAnimation] = useState(false)

  // Modal State & Advanced Generation Configuration
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalMonth, setModalMonth] = useState('October')
  const [modalYear, setModalYear] = useState(2026)
  const [scheduledDate, setScheduledDate] = useState('01 Nov 2026')
  const [paymentMethod, setPaymentMethod] = useState('Direct Interbank Electronic Transfer (1LINK / PRISM)')
  const [senderBank, setSenderBank] = useState('Habib Bank Limited (HBL)')
  const [senderAccountTitle, setSenderAccountTitle] = useState('Learning Grove School System (Pvt) Ltd')
  const [senderIBAN, setSenderIBAN] = useState('PK92 HABB 0001 4589 8820 01')
  const [selectAllModal, setSelectAllModal] = useState(false)

  // Fetch Teachers & Real Payrolls from Supabase Database
  const fetchData = async () => {
    try {
      setLoading(true)

      // 1. Fetch Teachers from database
      const { data: tData, error: tErr } = await supabase.from('teachers').select('*')
      if (tErr) console.error('Error fetching teachers:', tErr.message)

      // 2. Fetch Existing Payrolls from database chronologically
      const { data: pData, error: pErr } = await supabase
        .from('teacher_payrolls')
        .select('*')
        .order('created_at', { ascending: true })

      if (pErr) console.error('Error fetching payrolls:', pErr.message)
      setExistingPayrolls(pData || [])

const formattedTeachers: TeacherItem[] = (tData || []).map((t: TeacherDatabaseRow) => ({
        ...t,
        monthly_salary: Number(t.monthly_salary || 50000),
        modalSelected: false,
      }))

      setTeachers(formattedTeachers)
    } catch (err) {
      console.error('Critical fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const formatPKR = (amount: number) => `Rs ${(amount || 0).toLocaleString('en-PK')}`

  const handleModalSelectAll = () => {
    const nextVal = !selectAllModal
    setSelectAllModal(nextVal)
    setTeachers(teachers.map((t) => ({ ...t, modalSelected: nextVal })))
  }

  const handleModalTeacherToggle = (id: string) => {
    setTeachers(teachers.map((t) => (t.id === id ? { ...t, modalSelected: !t.modalSelected } : t)))
  }

  // Generate Bulk Paystips with real-time unpaid prior month filtering
  const handleGenerateBulkPaystips = async () => {
    const selectedTeachers = teachers.filter((t) => t.modalSelected)
    if (selectedTeachers.length === 0) {
      alert('Please select at least one teacher inside the modal.')
      return
    }

    setSubmitting(true)

    try {
      const modalMonthIdx = ALL_MONTHS.indexOf(modalMonth)

      for (const t of selectedTeachers) {
        const baseSal = t.monthly_salary

        // STRICT: Find only genuinely unpaid records prior to modalMonth whose net_salary > 0
        const teacherPayrolls = existingPayrolls.filter(
          (p) => p.teacher_id === t.id && Number(p.year) === modalYear && p.status !== 'Paid' && Number(p.net_salary) > 0
        )

        teacherPayrolls.sort((a, b) => ALL_MONTHS.indexOf(a.month) - ALL_MONTHS.indexOf(b.month))

        const priorUnpaidList = teacherPayrolls.filter(
          (p) => ALL_MONTHS.indexOf(p.month) < modalMonthIdx
        )

        const arrearsAmount = priorUnpaidList.length * baseSal
        const totalNet = baseSal + arrearsAmount

        const priorMonthNames = priorUnpaidList.map((p) => `${p.month} ${modalYear}`).join(', ')
        const descriptionNote = priorMonthNames
          ? `Payment covers salary for ${modalMonth} ${modalYear} + Arrears (${priorMonthNames})`
          : `Payment covers salary for ${modalMonth} ${modalYear}`

        const recordToInsert = {
          teacher_id: t.id,
          record_code: `PAY-${modalYear}-${Date.now().toString().slice(-4)}`,
          month: modalMonth,
          year: modalYear,
          base_salary: baseSal,
          total_deductions: 0,
          net_salary: totalNet > 0 ? totalNet : baseSal,
          status: 'Processing',
          payment_date: `Scheduled for ${scheduledDate}`,
          payment_method: paymentMethod,
          sender_bank: senderBank,
          sender_account_title: senderAccountTitle,
          sender_iban: senderIBAN,
          sender_branch: 'Gulberg III Branch, Lahore',
          receiver_bank: t.bank_name || 'Habib Bank Limited',
          receiver_account_title: t.full_name,
          receiver_iban: t.iban || 'PK36HABB0000123456789012',
          receiver_branch: 'Main Branch',
          deductions_list: [
            {
              id: `cov-${Date.now()}`,
              title: 'Salary & Clearance Note',
              amount: 0,
              reason: descriptionNote,
            },
          ],
          payment_proof: null,
        }

        const { error: insertErr } = await supabase.from('teacher_payrolls').insert([recordToInsert])
        if (insertErr) {
          console.error('Error inserting payroll:', insertErr.message)
        }
      }

      setSubmitting(false)
      setSuccessAnimation(true)

      setTimeout(() => {
        setSuccessAnimation(false)
        setIsModalOpen(false)
        fetchData()
      }, 1800)

    } catch (err) {
      console.error('Error in bulk generation:', err)
      setSubmitting(false)
    }
  }

  // Live Clear / Mark as Paid with Real-Time Re-calculation of Subsequent Unpaid Payrolls
  const handleToggleStatus = async (record: PayrollRecordItem) => {
    const nextStatus = record.status === 'Paid' ? 'Processing' : 'Paid'
    const disbursedText = nextStatus === 'Paid' ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date()) : 'Scheduled'

    const recordMonthIdx = ALL_MONTHS.indexOf(record.month)

    if (nextStatus === 'Paid') {
      // 1. Find all prior/current unpaid records up to this month to mark as Paid & Zero-out
      const teacherUnpaidPrior = existingPayrolls.filter(
        (p) => p.teacher_id === record.teacher_id && 
               Number(p.year) === Number(record.year) && 
               p.status !== 'Paid' && 
               ALL_MONTHS.indexOf(p.month) <= recordMonthIdx
      )

      const idsToUpdate = teacherUnpaidPrior.map((p) => p.id)
      await supabase
        .from('teacher_payrolls')
        .update({ status: 'Paid', payment_date: disbursedText })
        .in('id', idsToUpdate)

      for (const priorRec of teacherUnpaidPrior) {
        if (priorRec.id === record.id) continue

        const updatedReason = `Paid with ${record.month} ${record.year}`
        await supabase
          .from('teacher_payrolls')
          .update({ 
            status: 'Paid', 
            net_salary: 0, 
            payment_date: disbursedText,
            deductions_list: [
              {
                id: `zero-${Date.now()}`,
                title: 'Clubbed Payment Note',
                amount: 0,
                reason: updatedReason,
              }
            ]
          })
          .eq('id', priorRec.id)
      }

      // 2. REAL-TIME FIX: Automatically re-calculate any SUBSEQUENT (future) unpaid records for this teacher
      // so their arrears description and net salary immediately reflect that prior months are now paid!
      const subsequentUnpaid = existingPayrolls.filter(
        (p) => p.teacher_id === record.teacher_id && 
               Number(p.year) === Number(record.year) && 
               p.status !== 'Paid' && 
               ALL_MONTHS.indexOf(p.month) > recordMonthIdx
      )

      for (const subRec of subsequentUnpaid) {
        const subMonthIdx = ALL_MONTHS.indexOf(subRec.month)
        
        // Find remaining genuinely unpaid months before this subsequent record
        const activePriorUnpaid = existingPayrolls.filter(
          (p) => p.teacher_id === record.teacher_id && 
                 Number(p.year) === Number(record.year) && 
                 p.status !== 'Paid' && 
                 Number(p.net_salary) > 0 &&
                 ALL_MONTHS.indexOf(p.month) < subMonthIdx &&
                 ALL_MONTHS.indexOf(p.month) > recordMonthIdx // Only those after the newly paid month
        )

        const baseSal = Number(subRec.base_salary || 50000)
        const newArrearsAmt = activePriorUnpaid.length * baseSal
        const newTotalNet = baseSal + newArrearsAmt

        const priorNames = activePriorUnpaid.map((p) => `${p.month} ${record.year}`).join(', ')
        const newDesc = priorNames
          ? `Payment covers salary for ${subRec.month} ${subRec.year} + Arrears (${priorNames})`
          : `Payment covers salary for ${subRec.month} ${subRec.year}`

        await supabase
          .from('teacher_payrolls')
          .update({
            net_salary: newTotalNet,
            deductions_list: [
              {
                id: `sub-update-${Date.now()}`,
                title: 'Salary & Clearance Note',
                amount: 0,
                reason: newDesc,
              }
            ]
          })
          .eq('id', subRec.id)
      }

    } else {
      // Revert to Processing
      await supabase
        .from('teacher_payrolls')
        .update({ status: nextStatus, payment_date: disbursedText })
        .eq('id', record.id)
    }

    fetchData()
  }

  const filteredTeachersForModal = useMemo(() => {
    return teachers.filter(
      (t) =>
        t.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.emp_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.assigned_department.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }, [teachers, searchQuery])

  const modalSelectedCount = teachers.filter((t) => t.modalSelected).length

  if (loading) {
    return (
      <div className="flex h-[70vh] w-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={36} className="animate-spin text-teal-700" />
          <p className="text-xs font-semibold text-slate-500">Loading payroll dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bulk Teacher Payment & Paystips Hub"
        eyebrow="Accounts & Finance Hub"
        description="Production-grade payroll hub with real-time cascading updates and accurate arrears re-calculation."
        action={
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 transition"
          >
            <Layers size={15} />
            Generate Bulk Paystips
          </button>
        }
      />

      {/* DATABASE PAYROLL STATUS TRACKER */}
      <Card className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Database Payroll Records & Status Tracker</h3>
            <p className="text-xs text-slate-400">Marking a payment as Paid instantly updates all subsequent pending paystips in real time.</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Record Code</th>
                <th className="px-4 py-3 font-medium">Teacher Name</th>
                <th className="px-4 py-3 font-medium">Billing Period & Details</th>
                <th className="px-4 py-3 font-medium">Net Disbursed</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Clear / Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {existingPayrolls.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No payroll records generated yet. Click <b>'Generate Bulk Paystips'</b> above to start.
                  </td>
                </tr>
              ) : (
                existingPayrolls.map((p) => {
                  const isPaid = p.status === 'Paid'
                 let clearanceDetail = p.deductions_list?.find((d: { title?: string }) => d.title)?.reason || `Salary for ${p.month} ${p.year}`
                  
                  if (clearanceDetail.includes('Prior Unpaid Dues') || clearanceDetail.includes('Database Pending Dues')) {
                    clearanceDetail = `Payment covers salary for ${p.month} ${p.year}`
                  }

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60 transition">
                      <td className="px-4 py-3.5 font-mono font-bold text-slate-800 text-[11px]">{p.record_code}</td>
                      <td className="px-4 py-3.5 font-bold text-slate-800">{p.receiver_account_title}</td>
                      <td className="px-4 py-3.5 text-slate-600">
                        <p className="font-semibold text-slate-800">{p.month} {p.year}</p>
                        <p className="text-[10px] text-teal-800">{clearanceDetail}</p>
                      </td>
                      <td className="px-4 py-3.5 font-extrabold text-slate-900">{formatPKR(p.net_salary)}</td>
                      <td className="px-4 py-3.5">
                        <Pill tone={isPaid ? 'green' : 'amber'}>
                          {isPaid ? <CheckCircle2 size={12} className="mr-1 inline" /> : <Clock size={12} className="mr-1 inline" />}
                          {p.status}
                        </Pill>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          onClick={() => handleToggleStatus(p)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold shadow-xs transition ${
                            isPaid
                              ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                              : 'bg-emerald-700 text-white hover:bg-emerald-800'
                          }`}
                        >
                          {isPaid ? 'Revert to Processing' : 'Mark as Paid'}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* MODAL FOR GENERATING PAYSTIPS */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            
            {successAnimation ? (
              <div className="flex flex-col items-center justify-center py-12 space-y-4">
                <div className="size-16 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 animate-bounce">
                  <Check size={36} strokeWidth={3} />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Paystips Generated Successfully!</h3>
                <p className="text-xs text-slate-500">Updating dashboard records...</p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="rounded-xl bg-teal-50 p-2 text-teal-700">
                      <Layers size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Generate Bulk Paystips Configuration</h3>
                      <p className="text-[11px] text-slate-400">Select target month and teachers. Only active unpaid prior months will be bundled as arrears.</p>
                    </div>
                  </div>
                  <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                    <X size={18} />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Target Payroll Month</label>
                    <select
                      value={modalMonth}
                      onChange={(e) => setModalMonth(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500 shadow-xs"
                    >
                      {ALL_MONTHS.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Target Year</label>
                    <select
                      value={modalYear}
                      onChange={(e) => setModalYear(Number(e.target.value))}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500 shadow-xs"
                    >
                      <option value={2026}>2026</option>
                      <option value={2025}>2025</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Scheduled Disbursement Date</label>
                    <div className="relative">
                      <Calendar className="absolute left-3.5 top-3 text-slate-400" size={15} />
                      <input
                        type="text"
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-500 shadow-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method</label>
                    <div className="relative">
                      <CreditCard className="absolute left-3.5 top-3 text-slate-400" size={15} />
                      <input
                        type="text"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-500 shadow-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* TEACHER SELECTION TABLE INSIDE MODAL */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-800">
                      Select Teachers For {modalMonth} {modalYear} ({modalSelectedCount} selected)
                    </label>
                    <div className="relative w-48">
                      <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search teacher..."
                        className="h-7 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-[11px] outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>

                  <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-100">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-400 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 w-8">
                            <input
                              type="checkbox"
                              checked={selectAllModal}
                              onChange={handleModalSelectAll}
                              className="size-3.5 accent-teal-700 cursor-pointer"
                            />
                          </th>
                          <th className="px-3 py-2 font-medium">Faculty Name</th>
                          <th className="px-3 py-2 font-medium">Department</th>
                          <th className="px-3 py-2 font-medium text-right">Monthly Salary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredTeachersForModal.map((t) => (
                          <tr key={t.id} className={`transition ${t.modalSelected ? 'bg-teal-50/50' : 'hover:bg-slate-50'}`}>
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={!!t.modalSelected}
                                onChange={() => handleModalTeacherToggle(t.id)}
                                className="size-3.5 accent-teal-700 cursor-pointer"
                              />
                            </td>
                            <td className="px-3 py-2 font-bold text-slate-800">{t.full_name}</td>
                            <td className="px-3 py-2 text-slate-600">{t.assigned_department}</td>
                            <td className="px-3 py-2 text-right font-extrabold text-slate-900">{formatPKR(t.monthly_salary)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateBulkPaystips}
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 transition disabled:bg-slate-300"
                  >
                    {submitting && <Loader2 size={14} className="animate-spin" />}
                    Confirm & Generate Paystips
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}