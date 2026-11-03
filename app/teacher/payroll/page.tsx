'use client'

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Eye,
  FileCheck,
  FileText,
  Info,
  Loader2,
  Paperclip,
  Printer,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import { Card, PageHeader, Pill } from '@/components/teacher-portal/shell'
import { createClient } from '@supabase/supabase-js'
import {supabase} from '@/lib/supabase'

interface DeductionDetail {
  id?: string
  title: string
  amount: number
  reason: string
}

interface BankTransferInfo {
  senderBank: string
  senderAccountTitle: string
  senderIBAN: string
  senderBranch: string
  receiverBank: string
  receiverAccountTitle: string
  receiverIBAN: string
  receiverBranch: string
}

interface PaymentProof {
  fileName: string
  fileSize: string
  uploadedAt: string
  fileType: 'pdf' | 'image'
  fileUrl?: string
}

interface PayrollRecord {
  id: string
  dbUuid?: string
  month: string
  year: number
  baseSalary: number
  previousDuesAdded: number
  totalDeductions: number
  netSalary: number
  paymentDate: string
  paymentMethod: string
  transactionRef?: string
  status: 'Paid' | 'Processing' | 'On Hold'
  deductionsList: DeductionDetail[]
  transferInfo: BankTransferInfo
  paymentProof?: PaymentProof | null
  dynamicArrearsString?: string
}

interface SalaryAdjustmentRecord {
  adjustmentNumber: string
  effectiveDate: string
  actionType: 'Increment' | 'Decrement' | 'Revision'
  previousSalary: number
  changeAmount: number
  newSalary: number
  reason: string
  approvedBy: string
}

interface LoggedInTeacherState {
  id: string
  emp_code: string
  name: string
}

interface SupabaseTeacherProfile {
  id: string;
  emp_code?: string;
  full_name?: string;
  monthly_salary?: number | string;
  bank_name?: string;
  bank_account_title?: string;
  iban?: string;
  assigned_department?: string;
  [key: string]: unknown;
}

interface SupabasePayrollRow {
  id: string;
  record_code?: string;
  teacher_id: string;
  month: string;
  year: number;
  base_salary?: number | string;
  previous_dues_added?: number | string;
  net_salary?: number | string;
  total_deductions?: number | string;
  payment_date?: string;
  payment_method?: string;
  transaction_ref?: string;
  status: 'Paid' | 'Processing' | 'On Hold';
  deductions_list?: DeductionDetail[];
  sender_bank?: string;
  sender_account_title?: string;
  sender_iban?: string;
  sender_branch?: string;
  receiver_bank?: string;
  receiver_account_title?: string;
  receiver_iban?: string;
  receiver_branch?: string;
  payment_proof?: PaymentProof | null;
  [key: string]: unknown;
}



const schoolBankProfileDefault: BankTransferInfo = {
  senderBank: 'Habib Bank Limited (HBL)',
  senderAccountTitle: 'Learning Grove School System (Pvt) Ltd',
  senderIBAN: 'PK92 HABB 0001 4589 8820 01',
  senderBranch: 'Corporate Branch, Gulberg III, Lahore',
  receiverBank: 'Habib Bank Limited (HBL)',
  receiverAccountTitle: 'Faculty Member',
  receiverIBAN: '',
  receiverBranch: 'Main Branch',
}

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

export default function TeacherPayrollPage() {
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear())
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null)
  const [previewProof, setPreviewProof] = useState<{ fileName: string; month: string; fileUrl?: string } | null>(null)

  // Real Database States
  const [loading, setLoading] = useState<boolean>(true)
const [teacherProfile, setTeacherProfile] = useState<SupabaseTeacherProfile | null>(null)
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([])
  const [salaryAdjustments, setSalaryAdjustments] = useState<SalaryAdjustmentRecord[]>([])
  const [allPayrolls, setAllPayrolls] = useState<SupabasePayrollRow[]>([])

  // Resolve Logged-in Teacher Session from LocalStorage
  const resolveTeacherSession = useCallback((): LoggedInTeacherState | null => {
    if (typeof window === 'undefined') return null

    const candidateKeys = ['current_teacher', 'teacher', 'teacher_session', 'user', 'auth_teacher']
    let raw: string | null = null

    for (const key of candidateKeys) {
      const val = localStorage.getItem(key)
      if (val) {
        raw = val
        break
      }
    }

    if (!raw) {
      console.warn('[Payroll Auth] No active teacher session found in localStorage.')
      return null
    }

    try {
      const parsed = JSON.parse(raw)
      const sessionData = {
        id: parsed.id || parsed.teacher_id || '',
        emp_code: parsed.emp_code || parsed.empCode || parsed.teacher_code || '',
        name: parsed.full_name || parsed.name || parsed.teacher || parsed.username || '',
      }
      return sessionData
    } catch (err) {
      console.error('[Payroll Auth] Failed to parse session JSON from localStorage:', err)
      return null
    }
  }, [])

  // Data Fetching from Supabase based on Logged-in Teacher
  useEffect(() => {
    async function fetchTeacherData() {
      try {
        setLoading(true)

        const session = resolveTeacherSession()

        // Query builder for 'teachers' table
        let query = supabase.from('teachers').select('*')

        if (session?.id) {
          query = query.eq('id', session.id)
        } else if (session?.emp_code) {
          query = query.eq('emp_code', session.emp_code)
        } else {
          console.warn('[Payroll Data] No session found. Falling back to fetch first available teacher record for preview.')
        }

        const { data: teacherData, error: teacherError } = await query.limit(1).single()

        if (teacherError || !teacherData) {
          console.error('[Payroll Data Error] Failed to fetch teacher profile:', teacherError?.message || 'No record found')
          setLoading(false)
          return
        }

        setTeacherProfile(teacherData)

        // Fetch Payroll Records for this specific teacher_id
        const { data: payrollsData, error: payrollsError } = await supabase
          .from('teacher_payrolls')
          .select('*')
          .eq('teacher_id', teacherData.id)
          .order('year', { ascending: false })

        setAllPayrolls(payrollsData || [])

        if (payrollsError) {
          console.error('[Payroll Data Error] Error fetching teacher payrolls:', payrollsError.message)
        } else if (payrollsData) {
          const formattedPayrolls: PayrollRecord[] = payrollsData.map((item) => {
            const baseSalary = Number(item.base_salary || 0)
            let actualPrevDues = Number(item.previous_dues_added || 0)
            let actualNet = Number(item.net_salary || 0)
            let dynamicArrearsString = ''

            // Processing UI Fallback Logic
            const isPending = item.status?.toLowerCase() !== 'paid'
            if (isPending) {
              const genuineUnpaidPrior = (payrollsData || []).filter((p) => {
                if (p.teacher_id !== item.teacher_id) return false
                if (p.status?.toLowerCase() === 'paid') return false 
                if (p.id === item.id) return false
                
                const pY = Number(p.year)
                const iY = Number(item.year)
                if (pY < iY) return true
                if (pY === iY && ALL_MONTHS.indexOf(p.month) < ALL_MONTHS.indexOf(item.month)) return true
                return false
              })

              actualPrevDues = genuineUnpaidPrior.length * baseSalary
              actualNet = Math.max(0, baseSalary + actualPrevDues - Number(item.total_deductions || 0))

              if (genuineUnpaidPrior.length > 0) {
                genuineUnpaidPrior.sort((a, b) => {
                  if (a.year !== b.year) return a.year - b.year
                  return ALL_MONTHS.indexOf(a.month) - ALL_MONTHS.indexOf(b.month)
                })
                dynamicArrearsString = genuineUnpaidPrior.map(p => `${p.month} ${p.year}`).join(', ')
              }
            }

            return {
              id: item.record_code || item.id,
              dbUuid: item.id,
              month: item.month,
              year: item.year,
              baseSalary: baseSalary,
              previousDuesAdded: actualPrevDues,
              totalDeductions: Number(item.total_deductions || 0),
              netSalary: actualNet,
              paymentDate: item.payment_date || 'Processing',
              paymentMethod: item.payment_method,
              transactionRef: item.transaction_ref,
              status: item.status,
              deductionsList: item.deductions_list || [],
              dynamicArrearsString,
              transferInfo: {
                senderBank: item.sender_bank || schoolBankProfileDefault.senderBank,
                senderAccountTitle: item.sender_account_title || schoolBankProfileDefault.senderAccountTitle,
                senderIBAN: item.sender_iban || schoolBankProfileDefault.senderIBAN,
                senderBranch: item.sender_branch || schoolBankProfileDefault.senderBranch,
                receiverBank: item.receiver_bank || teacherData.bank_name,
                receiverAccountTitle: item.receiver_account_title || teacherData.bank_account_title || teacherData.full_name,
                receiverIBAN: item.receiver_iban || teacherData.iban,
                receiverBranch: item.receiver_branch || 'Main Branch',
              },
              paymentProof: item.payment_proof || null,
            }
          })

          setPayrollRecords(formattedPayrolls)
        }

        // Fetch Salary Adjustments
        const { data: adjustmentsData, error: adjustmentsError } = await supabase
          .from('salary_adjustments')
          .select('*')
          .eq('teacher_id', teacherData.id)
          .order('created_at', { ascending: false })

        if (adjustmentsError) {
          console.error('[Payroll Data Error] Error fetching salary adjustments:', adjustmentsError.message)
        } else if (adjustmentsData) {
          const formattedAdjustments: SalaryAdjustmentRecord[] = adjustmentsData.map((adj) => ({
            adjustmentNumber: adj.adjustment_number,
            effectiveDate: adj.effective_date,
            actionType: adj.action_type,
            previousSalary: Number(adj.previous_salary),
            changeAmount: Number(adj.change_amount),
            newSalary: Number(adj.new_salary),
            reason: adj.reason,
            approvedBy: adj.approved_by,
          }))
          setSalaryAdjustments(formattedAdjustments)
        }
      } catch (err) {
        console.error('[Payroll Critical Error] Unexpected error during data synchronization:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchTeacherData()
  }, [resolveTeacherSession])

  const formatPKR = (amount: number) => {
    return `Rs ${(amount || 0).toLocaleString('en-PK')}`
  }

  const handleDownloadProof = (fileName: string, fileUrl?: string) => {
    if (!fileUrl) {
      alert(`Downloading official receipt: ${fileName} \n(Document available securely upon transfer clearance)`)
      return
    }
    const link = document.createElement('a')
    link.href = fileUrl
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Current Month Data computation
  const currentMonthData = useMemo(() => {
    if (payrollRecords.length > 0) return payrollRecords[0]
    
    const currentMonthName = new Date().toLocaleString('default', { month: 'long' })
    const currentYearNum = new Date().getFullYear()

    return {
      id: `PAY-${currentYearNum}-${new Date().getMonth() + 1}`,
      month: currentMonthName,
      year: currentYearNum,
      baseSalary: Number(teacherProfile?.monthly_salary || 0),
      totalDeductions: 0,
      netSalary: Number(teacherProfile?.monthly_salary || 0),
      paymentDate: 'Processing',
      paymentMethod: 'Direct Interbank Electronic Transfer (1LINK / PRISM)',
      status: 'Processing' as const,
      deductionsList: [],
      transferInfo: {
        ...schoolBankProfileDefault,
        receiverBank: teacherProfile?.bank_name || 'Habib Bank Limited (HBL)',
        receiverAccountTitle: teacherProfile?.bank_account_title || teacherProfile?.full_name || 'Faculty Member',
        receiverIBAN: teacherProfile?.iban || '',
        receiverBranch: 'Main Branch',
      },
      paymentProof: null,
    }
  }, [payrollRecords, teacherProfile])

  const filteredHistory = useMemo(() => {
    return payrollRecords.filter((item) => item.year === selectedYear)
  }, [payrollRecords, selectedYear])

  const toggleRow = (id: string) => {
    setExpandedRowId((prev) => (prev === id ? null : id))
  }

  if (loading) {
    return (
      <div className="flex h-[70vh] w-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={36} className="animate-spin text-teal-700" />
          <p className="text-xs font-semibold text-slate-500">Loading your secure payroll record...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Salary & Payroll"
        eyebrow="Faculty Remuneration"
        description="Review your monthly salary, verified account details, deduction logs, and payment receipts."
      />

      {/* TOP SECTION: CURRENT PAYROLL & REGISTERED BANK DETAILS */}
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr] mb-6">
        <Card className="p-6 flex flex-col justify-between border-teal-200/80 bg-gradient-to-br from-white via-white to-teal-50/20">
          <div>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
                    Current Payroll
                  </p>
                  <Pill tone={currentMonthData.status === 'Paid' ? 'green' : 'amber'}>
                    {currentMonthData.status === 'Paid' ? (
                      <CheckCircle2 size={12} className="mr-1 inline text-emerald-700" />
                    ) : (
                      <Clock size={12} className="mr-1 inline text-amber-700" />
                    )}
                    {currentMonthData.status}
                  </Pill>
                </div>

                <div className="mt-2 flex items-center gap-2.5">
                  {currentMonthData.status === 'Paid' ? (
                    <CheckCircle2 size={24} className="text-emerald-600 shrink-0" />
                  ) : (
                    <Clock size={24} className="text-amber-500 shrink-0" />
                  )}
                  <p className="text-3xl font-extrabold text-slate-900 tracking-tight">
                    {formatPKR(currentMonthData.netSalary)}
                  </p>
                </div>

                <p className="mt-1 text-xs text-slate-500">
                  Total payable for <b>{currentMonthData.month} {currentMonthData.year}</b>
                </p>
              </div>

              <div className="rounded-2xl bg-teal-700 p-3.5 text-white shadow-sm">
                <Wallet size={26} />
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50/80 border border-slate-100 p-4 text-xs">
              <div>
                <p className="text-slate-400 font-medium">Monthly Agreed Salary</p>
                <p className="mt-1 font-bold text-slate-800 text-sm">
                  {formatPKR(currentMonthData.baseSalary)}
                </p>
                <span className="text-[10px] text-emerald-600 font-medium">Full Compensation</span>
              </div>
              <div className="border-l border-slate-200/80 pl-4">
                <p className="text-slate-400 font-medium">Scheduled Payout Date</p>
                <p className="mt-1 font-bold text-slate-800 text-sm">
                  {currentMonthData.paymentDate}
                </p>
                <span className="text-[10px] text-teal-700 font-medium">Direct Deposit</span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span className="text-slate-400">
              {currentMonthData.status === 'Processing'
                ? 'Transaction reference ID will generate once cleared by accounts.'
                : `Reference: ${currentMonthData.transactionRef}`}
            </span>
          </div>
        </Card>

        {/* Registered Bank Account Details Card */}
        <Card className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Building2 size={18} className="text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900">Your Registered Bank Account</h3>
              </div>
              <Pill tone="green">
                <CheckCircle2 size={11} className="mr-1 inline" /> Verified
              </Pill>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Bank Name</span>
                <span className="font-semibold text-slate-800">{teacherProfile?.bank_name || 'N/A'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Branch</span>
                <span className="font-semibold text-slate-800">Main Branch</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Account Holder</span>
                <span className="font-semibold text-slate-800">
                  {teacherProfile?.bank_account_title || teacherProfile?.full_name || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">IBAN</span>
                <span className="font-mono font-bold text-slate-700">{teacherProfile?.iban || 'N/A'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Employee Code</span>
                <span className="font-mono font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  {teacherProfile?.emp_code || 'N/A'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-500 border border-slate-100 flex items-center gap-2">
            <ShieldCheck size={16} className="text-teal-700 shrink-0" />
            <span>Monthly salary is disbursed automatically into this account.</span>
          </div>
        </Card>
      </div>

      {/* SECTION 1: SALARY HISTORY TABLE WITH FULL-WIDTH EXPANDABLE DETAILS */}
      <Card className="mb-6">
        <div className="border-b border-slate-100 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Salary Records & Payment History</h2>
            <p className="mt-1 text-xs text-slate-400">
              Click the <b>View Details</b> button to review the transfer trail, uploaded bank slip, deductions, and payment invoice.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
            >
              <option value={2026}>Year 2026</option>
              <option value={2025}>Year 2025</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-400">
              <tr>
                <th className="px-5 py-3.5 font-medium">Month</th>
                <th className="px-5 py-3.5 font-medium">Disbursed Date</th>
                <th className="px-5 py-3.5 font-medium">Base Salary</th>
                <th className="px-5 py-3.5 font-medium text-center">Deductions</th>
                <th className="px-5 py-3.5 font-medium">Net Disbursed</th>
                <th className="px-5 py-3.5 font-medium">Reference Code</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                    No payroll records found for the selected year.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item) => {
                  const isExpanded = expandedRowId === item.id

                  // Find System Notes dynamically
                  const breakdownNote = item.deductionsList.find((d) => ['Salary & Arrears Breakdown', 'Salary & Clearance Note'].includes(d.title))
                  const clubbedNote = item.deductionsList.find((d) => d.title === 'Clubbed Payment Note')
                  
                  const computedArrears = Math.max(0, item.netSalary + item.totalDeductions - item.baseSalary)
                  const displayArrearsAmount = item.previousDuesAdded > 0 ? item.previousDuesAdded : computedArrears

                  let arrearsLabel = '+ Previous Unpaid Dues / Reimbursement Arrears'
                  
                  if (item.status !== 'Paid' && item.dynamicArrearsString) {
                    arrearsLabel = `+ Arrears (${item.dynamicArrearsString})`
                  } else if (breakdownNote && breakdownNote.reason.includes('+ Arrears (')) {
                    const match = breakdownNote.reason.match(/\+ Arrears \((.*?)\)/)
                    if (match) {
                      arrearsLabel = `+ Arrears (${match[1]})`
                    }
                  } else if (displayArrearsAmount > 0) {
                    const currentRaw = allPayrolls.find(p => p.id === item.dbUuid)
                    if (currentRaw) {
                      const priorUnpaid = allPayrolls.filter(
                        p => p.teacher_id === currentRaw.teacher_id && 
                             p.status?.toLowerCase() !== 'paid' && 
                             p.id !== currentRaw.id &&
                             ((Number(p.year) < Number(currentRaw.year)) || (Number(p.year) === Number(currentRaw.year) && ALL_MONTHS.indexOf(p.month) < ALL_MONTHS.indexOf(currentRaw.month))) &&
                             Number(p.net_salary) > 0
                      )
                      if (priorUnpaid.length > 0) {
                        priorUnpaid.sort((a, b) => ALL_MONTHS.indexOf(a.month) - ALL_MONTHS.indexOf(b.month))
                        const priorNames = priorUnpaid.map(p => `${p.month} ${p.year}`).join(', ')
                        arrearsLabel = `+ Arrears (${priorNames})`
                      }
                    }
                  }

                  // Only show actual user-defined deductions in the deductions breakdown card
                  const actualDeductions = item.deductionsList.filter(
                    (d) => !['Salary & Arrears Breakdown', 'Clubbed Payment Note', 'Salary & Clearance Note'].includes(d.title)
                  )

                  return (
                    <Fragment key={item.id}>
                      <tr className={`transition ${isExpanded ? 'bg-teal-50/40' : 'hover:bg-slate-50/60'}`}>
                        <td className="px-5 py-4 font-semibold text-slate-800">
                          {item.month} {item.year}
                        </td>
                        <td className="px-5 py-4 text-slate-500 font-mono text-[11px]">
                          {item.paymentDate}
                        </td>
                        <td className="px-5 py-4 font-medium text-slate-700">
                          {formatPKR(item.baseSalary)}
                        </td>
                        <td className="px-5 py-4 font-semibold text-center">
                          {item.totalDeductions > 0 ? (
                            <span className="text-rose-600">
                              - {formatPKR(item.totalDeductions)}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-normal">Rs 0</span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <div className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                            <span>{formatPKR(item.netSalary)}</span>
                          </div>
                        </td>

                        <td className="px-5 py-4 font-mono text-slate-500 text-[11px]">
                          {item.status === 'Paid' ? (
                            item.netSalary === 0 ? (
                              <Pill tone="slate">Clubbed</Pill>
                            ) : (
                              item.transactionRef || <span className="text-slate-400 italic">No Ref</span>
                            )
                          ) : (
                            <span className="text-amber-500 italic">Pending Transfer</span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <Pill tone={item.status === 'Paid' ? 'green' : 'amber'}>
                            {item.status === 'Paid' ? (
                              <CheckCircle2 size={12} className="mr-1 inline text-emerald-700" />
                            ) : (
                              <Clock size={12} className="mr-1 inline text-amber-700" />
                            )}
                            {item.status}
                          </Pill>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <button
                            onClick={() => toggleRow(item.id)}
                            title="View Deductions and Invoice"
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                              isExpanded
                                ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                                : 'border-slate-200 text-teal-800 hover:border-teal-300 hover:bg-teal-50'
                            }`}
                          >
                            <Eye size={15} />
                            <span>{isExpanded ? 'Close' : 'Details'}</span>
                            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </button>
                        </td>
                      </tr>

                      {/* FULL-WIDTH DETAILED DRAWER */}
                      {isExpanded && (
                        <tr>
                          <td colSpan={8} className="bg-slate-50/90 p-4 sm:p-6 lg:p-8 border-b-2 border-teal-600">
                            <div className="w-full space-y-6">

                              {/* 1. OFFICIAL ADMIN PAYMENT PROOF SLIP */}
                              <div className="rounded-2xl border border-teal-200/90 bg-white p-5 shadow-xs">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3.5 mb-4 gap-3">
                                  <div className="flex items-center gap-2.5">
                                    <div className="flex size-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                                      <Paperclip size={20} />
                                    </div>
                                    <div>
                                      <h3 className="text-sm font-bold text-slate-900">
                                        Official Payment Proof & Bank Transfer Slip
                                      </h3>
                                      <p className="text-[11px] text-slate-400">
                                        Bank acknowledgement deposit slip uploaded by School Finance Administration
                                      </p>
                                    </div>
                                  </div>

                                  <Pill tone={item.paymentProof ? 'green' : 'amber'}>
                                    {item.paymentProof ? 'Proof Verified' : 'Awaiting Upload'}
                                  </Pill>
                                </div>

                                {item.paymentProof ? (
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                    <div className="flex items-center gap-3 overflow-hidden">
                                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-800">
                                        <FileText size={20} />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-bold text-slate-800 truncate">
                                          {item.paymentProof.fileName}
                                        </p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                          <span>Size: {item.paymentProof.fileSize}</span>
                                          <span className="mx-2">•</span>
                                          <span>{item.paymentProof.uploadedAt}</span>
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        onClick={() =>
                                          setPreviewProof({
                                            fileName: item.paymentProof!.fileName,
                                            month: `${item.month} ${item.year}`,
                                            fileUrl: item.paymentProof!.fileUrl,
                                          })
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-700 shadow-xs"
                                      >
                                        <Eye size={14} /> View Proof Slip
                                      </button>
                                      <button
                                        onClick={() => handleDownloadProof(item.paymentProof!.fileName, item.paymentProof?.fileUrl)}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 shadow-xs"
                                      >
                                        <Download size={14} /> Download
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-3 rounded-xl border border-dashed border-amber-200 bg-amber-50/50 p-4 text-xs text-amber-800">
                                    <Clock size={18} className="text-amber-600 shrink-0" />
                                    <div>
                                      <p className="font-semibold">Official Payment Slip Pending</p>
                                      <p className="text-[11px] text-amber-700 mt-0.5">
                                        The accounts administration uploads bank stamped deposit advices once the bulk payroll clearance cycle completes.
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* 2. TRANSACTION TRAIL & SENDER/RECEIVER DETAILS */}
                              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3.5 mb-4 gap-3">
                                  <div className="flex items-center gap-2.5">
                                    <div className="flex size-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                                      <FileCheck size={20} />
                                    </div>
                                    <div>
                                      <h3 className="text-sm font-bold text-slate-900">
                                        Disbursement Transfer Details & Accounts Trail
                                      </h3>
                                      <p className="text-[11px] text-slate-400">
                                        Authorized interbank settlement transaction record
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    {item.status === 'Paid' ? (
                                      item.netSalary === 0 ? (
                                        <div className="flex items-center gap-2 rounded-xl bg-slate-100 border border-slate-200 px-3 py-1.5">
                                          <CheckCircle2 size={14} className="text-slate-600" />
                                          <span className="font-mono text-xs font-bold text-slate-700">
                                            SETTLED (CLUBBED PAYOUT)
                                          </span>
                                        </div>
                                      ) : (
                                        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5">
                                          <CheckCircle2 size={14} className="text-emerald-700" />
                                          <span className="font-mono text-xs font-bold text-emerald-800">
                                            REF: {item.transactionRef || 'CLEARED-NO-REF'}
                                          </span>
                                        </div>
                                      )
                                    ) : (
                                      <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5">
                                        <Clock size={14} className="text-amber-700" />
                                        <span className="text-xs font-semibold text-amber-800">
                                          Pending Clearance (Payment in Queue)
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="grid gap-4 md:grid-cols-2">
                                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs">
                                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200/80">
                                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        Sent From (Employer Account)
                                      </span>
                                      <Pill tone="slate">Corporate</Pill>
                                    </div>
                                    <div className="space-y-1.5">
                                      <div className="flex justify-between">
                                        <span className="text-slate-400">Organization Title:</span>
                                        <b className="text-slate-800 text-right">{item.transferInfo.senderAccountTitle}</b>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-400">Bank Name:</span>
                                        <span className="font-semibold text-slate-700">{item.transferInfo.senderBank}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-400">IBAN:</span>
                                        <span className="font-mono text-slate-800 font-bold">{item.transferInfo.senderIBAN}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-400">Branch:</span>
                                        <span className="text-slate-600">{item.transferInfo.senderBranch}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-4 text-xs">
                                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-teal-200/60">
                                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                                        Sent To (Beneficiary Faculty Account)
                                      </span>
                                      <Pill tone="green">
                                        <CheckCircle2 size={11} className="mr-1 inline text-emerald-700" />
                                        Verified Payee
                                      </Pill>
                                    </div>
                                    <div className="space-y-1.5">
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">Beneficiary Name:</span>
                                        <b className="text-teal-950 text-right">{item.transferInfo.receiverAccountTitle}</b>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">Bank Name:</span>
                                        <span className="font-semibold text-slate-800">{item.transferInfo.receiverBank}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">IBAN:</span>
                                        <span className="font-mono text-teal-950 font-bold">{item.transferInfo.receiverIBAN}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">Branch:</span>
                                        <span className="text-slate-700">{item.transferInfo.receiverBranch}</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* 3. DEDUCTIONS SECTION */}
                              {actualDeductions.length > 0 ? (
                                <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-xs">
                                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                                    <div className="flex items-center gap-2">
                                      <AlertCircle size={18} className="text-rose-600" />
                                      <h3 className="text-xs font-bold uppercase tracking-wider text-rose-800">
                                        Itemized Deductions & Reason Breakdown
                                      </h3>
                                    </div>
                                    <span className="text-xs font-bold text-rose-700 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
                                      Total Deducted: - {formatPKR(item.totalDeductions)}
                                    </span>
                                  </div>

                                  <div className="grid gap-3 sm:grid-cols-2">
                                    {actualDeductions.map((ded, idx) => (
                                      <div
                                        key={idx}
                                        className="flex flex-col justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs"
                                      >
                                        <div className="flex items-start justify-between gap-2">
                                          <p className="font-bold text-slate-800">{ded.title}</p>
                                          <span className="font-bold text-rose-600 whitespace-nowrap">
                                            - {formatPKR(ded.amount)}
                                          </span>
                                        </div>
                                        <p className="mt-2 text-[11px] text-slate-600 bg-white p-2.5 rounded-lg border border-slate-100 leading-relaxed">
                                          <b className="text-slate-800">Reason / Incident:</b> {ded.reason}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-white p-4 text-xs text-emerald-800 shadow-xs">
                                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                                  <span>
                                    {item.status === 'Paid'
                                      ? <b>Zero Deductions:</b>
                                      : <b>No Deductions Added:</b>} Full monthly salary {item.status === 'Paid' ? 'was authorized' : 'will be authorized'} without any penalties or retentions.
                                  </span>
                                </div>
                              )}

                              {/* 4. CLEAN FULL-WIDTH OFFICIAL INVOICE */}
                              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between border-b border-slate-200 pb-4 gap-4">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="rounded-md bg-teal-800 px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                                        Official Salary Invoice
                                      </span>
                                      <h4 className="text-sm font-bold text-slate-900">
                                        LEARNING GROVE SCHOOL SYSTEM
                                      </h4>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">
                                      Faculty Remuneration Advice & Settlement Statement • {item.month} {item.year}
                                    </p>
                                    <p className="text-[11px] text-slate-400">NTN: 3948201-9 • Lahore, Pakistan</p>
                                  </div>

                                  <div className="text-left sm:text-right">
                                    <p className="text-xs font-semibold text-slate-400">Invoice ID</p>
                                    <p className="font-mono text-xs font-bold text-slate-800">{item.id}</p>
                                    <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                                      Settlement Date: {item.paymentDate}
                                    </p>
                                  </div>
                                </div>

                                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl text-xs border border-slate-100">
                                  <div>
                                    <span className="text-slate-400 block text-[10px]">Faculty Member</span>
                                    <b className="text-slate-800">{teacherProfile?.full_name || 'Faculty Member'}</b>
                                  </div>
                                  <div>
                                    <span className="text-slate-400 block text-[10px]">Employee ID</span>
                                    <b className="font-mono text-slate-800">{teacherProfile?.emp_code || 'EMP-000'}</b>
                                  </div>
                                  <div>
                                    <span className="text-slate-400 block text-[10px]">Department</span>
                                    <span className="font-semibold text-slate-800">{teacherProfile?.assigned_department || 'Senior Lecturer'}</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400 block text-[10px]">Payment Channel</span>
                                    <span className="text-slate-700 font-medium">Interbank Electronic</span>
                                  </div>
                                </div>

                                <div className="mt-5 space-y-2 text-xs border-b border-slate-200 pb-4">
                                  <div className="flex justify-between py-1 text-slate-600">
                                    <span>Agreed Base Compensation</span>
                                    <span className="font-semibold text-slate-800">{formatPKR(item.baseSalary)}</span>
                                  </div>

                                  {displayArrearsAmount > 0 && (
                                    <div className="flex justify-between py-1 text-emerald-700">
                                      <span>{arrearsLabel}</span>
                                      <span className="font-semibold">+ {formatPKR(displayArrearsAmount)}</span>
                                    </div>
                                  )}

                                  {item.totalDeductions > 0 && (
                                    <div className="flex justify-between py-1 text-rose-600">
                                      <span>- Total Deductions Withheld</span>
                                      <span className="font-semibold">- {formatPKR(item.totalDeductions)}</span>
                                    </div>
                                  )}

                                  {item.netSalary === 0 && item.status === 'Paid' && clubbedNote && (
                                    <div className="flex justify-between py-1 text-amber-600">
                                      <span className="font-medium italic">{clubbedNote.reason} (Settled in subsequent payout)</span>
                                      <span className="font-semibold">- {formatPKR(item.baseSalary)}</span>
                                    </div>
                                  )}
                                </div>

                                <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                  <div>
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                                      Net Salary Disbursed to Bank Account
                                    </p>
                                    <div className="mt-1 flex items-center gap-2">
                                      {item.status === 'Paid' ? (
                                        <CheckCircle2 size={22} className="text-emerald-600 shrink-0" />
                                      ) : (
                                        <Clock size={22} className="text-amber-500 shrink-0" />
                                      )}
                                      <p className="text-2xl font-extrabold text-teal-950">
                                        {formatPKR(item.netSalary)}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() => window.print()}
                                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs"
                                    >
                                      <Printer size={14} /> Print Invoice
                                    </button>
                                    <button
                                      onClick={() => alert(`Downloading formal PDF receipt for ${item.month} ${item.year}.`)}
                                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 shadow-xs"
                                    >
                                      <Download size={14} /> Download PDF
                                    </button>
                                  </div>
                                </div>
                              </div>

                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* SECTION 2: SALARY ADJUSTMENTS & INCREMENT / DECREMENT HISTORY */}
      <Card>
        <div className="border-b border-slate-100 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Salary Adjustments & Increment / Decrement History
              </h2>
              <Pill tone="blue">Institutional Audit Trail</Pill>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Official faculty pay revisions, annual appraisals, scale upgrades, and administrative adjustments log.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-400">
              <tr>
                <th className="px-5 py-3.5 font-medium">Adjustment #</th>
                <th className="px-5 py-3.5 font-medium">Effective Date</th>
                <th className="px-5 py-3.5 font-medium">Action Type</th>
                <th className="px-5 py-3.5 font-medium">Previous Salary</th>
                <th className="px-5 py-3.5 font-medium">Change Amount</th>
                <th className="px-5 py-3.5 font-medium">New Salary (After)</th>
                <th className="px-5 py-3.5 font-medium">Reason / Remarks</th>
                <th className="px-5 py-3.5 font-medium text-right">Approved By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {salaryAdjustments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                    No salary adjustment records found.
                  </td>
                </tr>
              ) : (
                salaryAdjustments.map((adj) => {
                  const isIncrement = adj.actionType === 'Increment'
                  return (
                    <tr key={adj.adjustmentNumber} className="hover:bg-slate-50/60 transition">
                      <td className="px-5 py-4 font-mono font-bold text-slate-800 text-[10px]">
                        {adj.adjustmentNumber}
                      </td>
                      <td className="px-5 py-4 font-mono text-slate-500 text-[10px]">
                        {adj.effectiveDate}
                      </td>
                      <td className="px-5 py-4">
                        <Pill tone={isIncrement ? 'green' : 'rose'}>
                          {isIncrement ? (
                            <TrendingUp size={12} className="mr-1 inline text-emerald-700" />
                          ) : (
                            <TrendingDown size={12} className="mr-1 inline text-rose-700" />
                          )}
                          {adj.actionType}
                        </Pill>
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-600">
                        {formatPKR(adj.previousSalary)}
                      </td>
                      <td className="px-5 py-4 font-bold">
                        <span className={isIncrement ? 'text-emerald-700' : 'text-rose-600'}>
                          {isIncrement ? '+' : ''}
                          {formatPKR(adj.changeAmount)}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-extrabold text-slate-900">
                        {formatPKR(adj.newSalary)}
                      </td>

                      {/* TRUNCATED REMARKS WITH CSS HOVER TOOLTIP */}
                      <td className="px-5 py-4">
                        <div className="relative group inline-block max-w-[200px]">
                          <p className="truncate text-slate-700 font-medium cursor-help">
                            {adj.reason}
                          </p>
                          <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden w-72 rounded-xl bg-slate-900 px-3.5 py-2.5 text-[11px] font-normal text-white shadow-xl group-hover:block z-50 transition-opacity duration-200">
                            <div className="flex items-center gap-1.5 font-bold text-teal-300 pb-1 mb-1 border-b border-slate-700">
                              <Info size={13} /> Official Remarks / Appraisal Note
                            </div>
                            <p className="leading-relaxed text-slate-200">{adj.reason}</p>
                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-right font-medium text-slate-700 text-[10px] whitespace-nowrap">
                        {adj.approvedBy}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* POPUP MODAL TO PREVIEW THE ATTACHED BANK TRANSFER SLIP */}
      {previewProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileCheck size={18} className="text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  Bank Transfer Proof Slip ({previewProof.month})
                </h3>
              </div>
              <button
                onClick={() => setPreviewProof(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="my-5 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-8 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-teal-100 text-teal-800">
                <FileText size={28} />
              </div>
              <p className="mt-3 text-xs font-bold text-slate-800">{previewProof.fileName}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Official interbank confirmation stamped by bank.
              </p>

              {previewProof.fileUrl ? (
                <a 
                  href={previewProof.fileUrl} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-50 px-4 py-2 text-xs font-bold text-teal-700 border border-teal-200 hover:bg-teal-100 transition"
                >
                  <Eye size={16} /> Open Document in New Tab
                </a>
              ) : (
                <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
                  <CheckCircle2 size={14} /> 100% Verified Bank Clearance
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                onClick={() => setPreviewProof(null)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close Preview
              </button>
              <button
                onClick={() => {
                  handleDownloadProof(previewProof.fileName, previewProof.fileUrl)
                  setPreviewProof(null)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 shadow-xs"
              >
                <Download size={14} /> Download File
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}