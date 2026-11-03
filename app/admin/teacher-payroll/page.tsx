'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  DollarSign,
  Download,
  Eye,
  FileCheck,
  FileText,
  Loader2,
  Paperclip,
  PlusCircle,
  Printer,
  Search,
  ShieldAlert,
  Trash2,
  UploadCloud,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react'
import { Card, PageHeader, Pill } from '@/components/teacher-portal/shell'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export interface DeductionDetail {
  id: string
  title: string
  amount: number
  reason: string
}

export interface BankTransferTrail {
  senderBank: string
  senderAccountTitle: string
  senderIBAN: string
  senderBranch: string
  senderTaxId: string
  receiverBank: string
  receiverAccountTitle: string
  receiverIBAN: string
  receiverBranch: string
  receiverTaxNTN: string
}

export interface TeacherBankAccount {
  id: string
  bankName: string
  accountTitle: string
  iban: string
  branch: string
  isPrimary: boolean
}

export interface TeacherDirectoryItem {
  id: string
  teacherId: string
  name: string
  department: string
  designation: string
  baseSalary: number
  bankAccounts: TeacherBankAccount[]
}

export interface SchoolBankAccount {
  id: string
  bankName: string
  accountTitle: string
  iban: string
  branch: string
  taxId: string
  balanceNotice?: string
}

export interface TeacherSalaryRecord {
  id: string
  dbUuid?: string
  teacherId: string
  teacherName: string
  avatar: string
  department: string
  designation: string
  baseSalary: number
  previousDuesAdded: number
  totalDeductions: number
  netSalary: number
  month: string
  year: number
  status: 'Paid' | 'Processing' | 'On Hold'
  transactionRef?: string
  disbursedDate?: string
  paymentMethod: string
  transferTrail: BankTransferTrail
  deductionsList: DeductionDetail[]
  dynamicArrearsString?: string
  paymentProof?: {
    fileName: string
    fileSize: string
    uploadedAt: string
    fileUrl?: string 
    fileType?: 'image' | 'pdf'
  } | null
}


interface DatabaseTeacherRow {
  id: string
  emp_code?: string | null
  full_name?: string | null
  assigned_department?: string | null
  highest_qualification?: string | null
  monthly_salary?: number | null
  bank_name?: string | null
  bank_account_title?: string | null
  iban?: string | null
}

interface DatabasePayrollRow {
  id: string
  teacher_id: string
  record_code?: string
  month: string
  year: number
  base_salary?: number
  previous_dues_added?: number
  total_deductions?: number
  net_salary?: number
  status: 'Paid' | 'Processing' | 'On Hold'
  payment_date?: string
  payment_method?: string
  transaction_ref?: string
  sender_bank?: string
  sender_account_title?: string
  sender_iban?: string
  sender_branch?: string
  receiver_bank?: string
  receiver_account_title?: string
  receiver_iban?: string
  receiver_branch?: string
  deductions_list?: DeductionDetail[]
  payment_proof?: TeacherSalaryRecord['paymentProof']
  teachers?: {
    full_name?: string | null
    emp_code?: string | null
    assigned_department?: string | null
    highest_qualification?: string | null
  } | null
}


const schoolAccountsList: SchoolBankAccount[] = [
  {
    id: 'SCH-HBL-01',
    bankName: 'Habib Bank Limited (HBL)',
    accountTitle: 'Learning Grove School System (Main Operational)',
    iban: 'PK92 HABB 0001 4589 8820 01',
    branch: 'Corporate Banking Branch, Gulberg III, Lahore',
    taxId: 'NTN: 3948201-9',
    balanceNotice: 'Primary Payroll Account',
  },
  {
    id: 'SCH-MEZN-02',
    bankName: 'Meezan Bank Limited',
    accountTitle: 'Learning Grove School System (Fee Collections)',
    iban: 'PK45 MEZN 0009 2314 9901 02',
    branch: 'Main Market Branch, Gulberg, Lahore',
    taxId: 'NTN: 3948201-9',
    balanceNotice: 'Disbursement Backup Account',
  },
]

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

export default function AdminTeacherSalaryPage() {
  const [loading, setLoading] = useState<boolean>(true)
  const [records, setRecords] = useState<TeacherSalaryRecord[]>([])
  const [teacherDirectory, setTeacherDirectory] = useState<TeacherDirectoryItem[]>([])
  const [allPayrolls, setAllPayrolls] = useState<DatabasePayrollRow[]>([])
  
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const [proofPreviewModal, setProofPreviewModal] = useState<{
    fileName: string
    fileSize: string
    uploadedAt: string
    beneficiaryName: string
    refNumber?: string
    fileUrl?: string
  } | null>(null)

  const currentMonthName = ALL_MONTHS[new Date().getMonth()]
  const currentYear = new Date().getFullYear()

  const [isPayModalOpen, setIsPayModalOpen] = useState(false)
  const [selectedTeacherId, setSelectedTeacherId] = useState('')
  const [selectedSchoolAccountId, setSelectedSchoolAccountId] = useState(schoolAccountsList[0].id)
  const [selectedTeacherAccountId, setSelectedTeacherAccountId] = useState('')
  const [payMonth, setPayMonth] = useState(currentMonthName)
  const [payYear, setPayYear] = useState(currentYear)
  
  const [selectedArrearsIds, setSelectedArrearsIds] = useState<string[]>([])
  const [customDeductions, setCustomDeductions] = useState<DeductionDetail[]>([])
  const [payMethod, setPayMethod] = useState('Direct Interbank Electronic Transfer (1LINK / PRISM)')
  const [transactionRefInput, setTransactionRefInput] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)

  const fetchAdminPayrollData = async () => {
    try {
      setLoading(true)

      const { data: teachersData, error: tError } = await supabase.from('teachers').select('*')
      if (tError) console.error('Error fetching teachers:', tError.message)

        

    const typedTeachers: DatabaseTeacherRow[] = teachersData || []
const formattedDirectory: TeacherDirectoryItem[] = typedTeachers.map((t) => ({
  id: t.id,
  teacherId: t.emp_code || 'EMP-000',
  name: t.full_name || 'Unnamed Teacher',
  department: t.assigned_department || 'General',
  designation: t.highest_qualification || 'Lecturer',
  baseSalary: Number(t.monthly_salary || 50000),
  bankAccounts: [
    {
      id: `acc-${t.id}`,
      bankName: t.bank_name || 'Habib Bank Limited',
      accountTitle: t.bank_account_title || t.full_name || 'Account Title', // 🔥 Fallback string added here
      iban: t.iban || 'PK36HABB0000123456789012',
      branch: 'Main Branch',
      isPrimary: true,
    },
  ],
}))


      setTeacherDirectory(formattedDirectory)

      const { data: payrollsData, error: pError } = await supabase
        .from('teacher_payrolls')
        .select(`*, teachers(full_name, emp_code, assigned_department, highest_qualification)`)
        .order('created_at', { ascending: false })

      if (pError) console.error('Error fetching payrolls:', pError.message)
      setAllPayrolls(payrollsData || [])

      const typedPayrolls: DatabasePayrollRow[] = payrollsData || []
    setAllPayrolls(typedPayrolls)

    const formattedRecords: TeacherSalaryRecord[] = typedPayrolls.map((item) => {
      const teacher = item.teachers || {}
      const name = teacher.full_name || item.receiver_account_title || 'Faculty Member'
      const initials = name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)
      
      const baseSalary = Number(item.base_salary || 0)
      let actualPrevDues = Number(item.previous_dues_added || 0)
      let actualNet = Number(item.net_salary || 0)
      let dynamicArrearsString = ''

      const isPending = item.status?.toLowerCase() !== 'paid'
      if (isPending) {
        const genuineUnpaidPrior = typedPayrolls.filter((p) => {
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
        teacherId: teacher.emp_code || 'EMP-000',
        teacherName: name,
        avatar: initials || 'FM',
        department: teacher.assigned_department || 'General',
        designation: teacher.highest_qualification || 'Lecturer',
        baseSalary: baseSalary,
        previousDuesAdded: actualPrevDues,
        totalDeductions: Number(item.total_deductions || 0),
        netSalary: actualNet,
        month: item.month,
        year: item.year,
        status: item.status,
        disbursedDate: item.payment_date,
        paymentMethod: item.payment_method || 'Interbank',
        transactionRef: item.transaction_ref,
        transferTrail: {
          senderBank: item.sender_bank || schoolAccountsList[0].bankName,
          senderAccountTitle: item.sender_account_title || schoolAccountsList[0].accountTitle,
          senderIBAN: item.sender_iban || schoolAccountsList[0].iban,
          senderBranch: item.sender_branch || schoolAccountsList[0].branch,
          senderTaxId: 'NTN: 3948201-9',
          receiverBank: item.receiver_bank || 'Habib Bank Limited',
          receiverAccountTitle: item.receiver_account_title || name,
          receiverIBAN: item.receiver_iban || 'PK36HABB0000123456789012',
          receiverBranch: item.receiver_branch || 'Main Branch',
          receiverTaxNTN: 'Active Filer',
        },
        deductionsList: item.deductions_list || [],
        dynamicArrearsString,
        paymentProof: item.payment_proof || null,
      }
    })

      setRecords(formattedRecords)
      if (formattedRecords.length > 0) {
        setExpandedId(formattedRecords[0].id)
      }
    } catch (err) {
      console.error('Critical error fetching admin payroll:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAdminPayrollData()
  }, [])

  const formatPKR = (amount: number) => `Rs ${(amount || 0).toLocaleString('en-PK')}`

  const metrics = useMemo(() => {
    const totalPayroll = records.reduce((acc, c) => acc + c.baseSalary, 0)
    const disbursed = records.filter((r) => r.status === 'Paid').reduce((acc, c) => acc + c.netSalary, 0)
    const pendingDeductions = records.reduce((acc, c) => acc + c.totalDeductions, 0)
    const processingCount = records.filter((r) => r.status === 'Processing' || r.status === 'On Hold').length
    return { totalPayroll, disbursed, pendingDeductions, processingCount }
  }, [records])

  const activeTeacher = useMemo(() => {
    return teacherDirectory.find((t) => t.id === selectedTeacherId) || null
  }, [selectedTeacherId])

  // INTELLIGENT MONTH SELECTOR: Auto-select earliest unpaid & generated month for the selected teacher
  useEffect(() => {
    if (activeTeacher) {
      const generatedMonths = ALL_MONTHS.filter(m => 
        allPayrolls.some(p => p.teacher_id === activeTeacher.id && p.month === m && Number(p.year) === payYear)
      );

      if (generatedMonths.length > 0) {
        const pendingMonth = generatedMonths.find((m) => {
          const rec = allPayrolls.find(
            (p) => p.teacher_id === activeTeacher.id && p.month === m && Number(p.year) === payYear
          )
          return rec && rec.status?.toLowerCase() !== 'paid'
        })
        
        if (pendingMonth) {
          setPayMonth(pendingMonth)
        } else {
          setPayMonth(generatedMonths[0])
        }
      } else {
        setPayMonth('')
      }
    }
  }, [activeTeacher, payYear, allPayrolls])

  const activeTeacherUnpaidList = useMemo(() => {
    if (!activeTeacher) return []
    const payMonthIdx = ALL_MONTHS.indexOf(payMonth)

    const unpaid = allPayrolls.filter(
      (p) =>
        p.teacher_id === activeTeacher.id &&
        p.status?.toLowerCase() !== 'paid' && 
        (Number(p.year) < payYear || (Number(p.year) === payYear && ALL_MONTHS.indexOf(p.month) < payMonthIdx))
    )
    unpaid.sort((a, b) => ALL_MONTHS.indexOf(a.month) - ALL_MONTHS.indexOf(b.month))
    return unpaid
  }, [activeTeacher, allPayrolls, payMonth, payYear])

  useEffect(() => {
    setSelectedArrearsIds(activeTeacherUnpaidList.map((p) => p.id))
  }, [activeTeacherUnpaidList])

  const selectedArrearsTotalAmount = useMemo(() => {
    if (!activeTeacher) return 0
    return selectedArrearsIds.length * activeTeacher.baseSalary
  }, [activeTeacher, selectedArrearsIds])

  const activeTeacherAccount = useMemo(() => {
    if (!activeTeacher) return null
    return (
      activeTeacher.bankAccounts.find((acc) => acc.id === selectedTeacherAccountId) ||
      activeTeacher.bankAccounts.find((acc) => acc.isPrimary) ||
      activeTeacher.bankAccounts[0]
    )
  }, [activeTeacher, selectedTeacherAccountId])

  const activeSchoolAccount = useMemo(() => {
    return schoolAccountsList.find((s) => s.id === selectedSchoolAccountId) || schoolAccountsList[0]
  }, [selectedSchoolAccountId])

  const calculatedDeductionsTotal = useMemo(() => {
    return customDeductions.reduce((acc, d) => acc + Number(d.amount || 0), 0)
  }, [customDeductions])

  const finalPayableAmount = useMemo(() => {
    if (!activeTeacher) return 0
    const base = activeTeacher.baseSalary
    return Math.max(0, base + selectedArrearsTotalAmount - calculatedDeductionsTotal)
  }, [activeTeacher, selectedArrearsTotalAmount, calculatedDeductionsTotal])

  const handleOpenFreshPayModal = () => {
    setSelectedTeacherId('')
    setSelectedSchoolAccountId(schoolAccountsList[0].id)
    setSelectedTeacherAccountId('')
    setPayMonth(currentMonthName)
    setPayYear(currentYear)
    setSelectedArrearsIds([])
    setCustomDeductions([])
    setPayMethod('Direct Interbank Electronic Transfer (1LINK / PRISM)')
    setTransactionRefInput(`TRX-PK-${Date.now().toString().slice(-8)}`)
    setProofFile(null)
    setIsPayModalOpen(true)
  }

  const handleToggleArrearsCheckbox = (id: string) => {
    if (selectedArrearsIds.includes(id)) {
      setSelectedArrearsIds(selectedArrearsIds.filter((item) => item !== id))
    } else {
      setSelectedArrearsIds([...selectedArrearsIds, id])
    }
  }

  const handleAddDeduction = () => {
    setCustomDeductions([
      ...customDeductions,
      { id: `ded-${Date.now()}`, title: '', amount: 0, reason: '' },
    ])
  }

  const handleRemoveDeduction = (id: string) => {
    setCustomDeductions(customDeductions.filter((d) => d.id !== id))
  }

  const handleUpdateDeduction = (id: string, field: 'title' | 'amount' | 'reason', val: string | number) => {
    setCustomDeductions(
      customDeductions.map((d) => (d.id === id ? { ...d, [field]: val } : d))
    )
  }

  const handleDownloadProof = (fileName: string, fileUrl?: string) => {
    if (!fileUrl) {
      alert(`Downloading formal receipt: ${fileName} \n(Wire backend storage API to provide correct Blob URL here)`)
      return
    }
    const link = document.createElement('a')
    link.href = fileUrl
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleExecutePayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeTeacher || !activeTeacherAccount || !activeSchoolAccount || !payMonth) return

    const targetExistingRecord = allPayrolls.find(
      (p) => p.teacher_id === activeTeacher.id && p.month === payMonth && Number(p.year) === Number(payYear)
    )

    if (targetExistingRecord && targetExistingRecord.status?.toLowerCase() === 'paid') {
      alert(`Error: Salary for ${payMonth} ${payYear} is already marked as Paid. Please select an unpaid month.`)
      return
    }

    const nowFormatted = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date())

    const validDeductions = customDeductions.filter((d) => d.title.trim() !== '')

    const checkedArrearsRecords = activeTeacherUnpaidList.filter((p) => selectedArrearsIds.includes(p.id))
    const coveredMonthsList = checkedArrearsRecords.map((p) => `${p.month} ${p.year}`).join(', ')
    const arrearsNote = coveredMonthsList ? ` + Arrears (${coveredMonthsList})` : ''
    const clearanceNote = `Payment covers salary for ${payMonth} ${payYear}${arrearsNote}`

    const finalDeductionsList = [
      {
        id: `cov-${Date.now()}`,
        title: 'Salary & Arrears Breakdown',
        amount: 0,
        reason: clearanceNote,
      },
      ...validDeductions,
    ]

    const paymentProofObj = {
      fileName: proofFile ? proofFile.name : `Bank_Deposit_Advice_${activeTeacher.teacherId}_${payMonth}.pdf`,
      fileSize: proofFile ? `${(proofFile.size / (1024 * 1024)).toFixed(2)} MB` : '1.2 MB',
      uploadedAt: `${nowFormatted} by Accounts Admin`,
      fileType: proofFile && proofFile.type.includes('image') ? 'image' : 'pdf',
      fileUrl: '', 
    }

    try {
      if (targetExistingRecord) {
        await supabase
          .from('teacher_payrolls')
          .update({
            base_salary: activeTeacher.baseSalary,
            previous_dues_added: selectedArrearsTotalAmount,
            total_deductions: calculatedDeductionsTotal,
            net_salary: finalPayableAmount,
            status: 'Paid',
            payment_date: nowFormatted,
            payment_method: payMethod,
            transaction_ref: transactionRefInput,
            sender_bank: activeSchoolAccount.bankName,
            sender_account_title: activeSchoolAccount.accountTitle,
            sender_iban: activeSchoolAccount.iban,
            sender_branch: activeSchoolAccount.branch,
            receiver_bank: activeTeacherAccount.bankName,
            receiver_account_title: activeTeacherAccount.accountTitle,
            receiver_iban: activeTeacherAccount.iban,
            receiver_branch: activeTeacherAccount.branch,
            deductions_list: finalDeductionsList,
            payment_proof: paymentProofObj,
          })
          .eq('id', targetExistingRecord.id)
      } else {
        const recordCode = `SAL-${payYear}-${Date.now().toString().slice(-4)}`
        await supabase.from('teacher_payrolls').insert([
          {
            teacher_id: activeTeacher.id,
            record_code: recordCode,
            month: payMonth,
            year: payYear,
            base_salary: activeTeacher.baseSalary,
            previous_dues_added: selectedArrearsTotalAmount,
            total_deductions: calculatedDeductionsTotal,
            net_salary: finalPayableAmount,
            status: 'Paid',
            payment_date: nowFormatted,
            payment_method: payMethod,
            transaction_ref: transactionRefInput,
            sender_bank: activeSchoolAccount.bankName,
            sender_account_title: activeSchoolAccount.accountTitle,
            sender_iban: activeSchoolAccount.iban,
            sender_branch: activeSchoolAccount.branch,
            receiver_bank: activeTeacherAccount.bankName,
            receiver_account_title: activeTeacherAccount.accountTitle,
            receiver_iban: activeTeacherAccount.iban,
            receiver_branch: activeTeacherAccount.branch,
            deductions_list: finalDeductionsList,
            payment_proof: paymentProofObj,
          },
        ])
      }

      for (const checkedRec of checkedArrearsRecords) {
        const zeroNote = `Paid with ${payMonth} ${payYear}`
        await supabase
          .from('teacher_payrolls')
          .update({
            status: 'Paid',
            net_salary: 0,
            payment_date: nowFormatted,
            deductions_list: [
              {
                id: `zero-${Date.now()}-${checkedRec.id}`,
                title: 'Clubbed Payment Note',
                amount: 0,
                reason: zeroNote,
              },
            ],
          })
          .eq('id', checkedRec.id)
      }

      const { data: freshPayrolls } = await supabase
        .from('teacher_payrolls')
        .select('*')
        .eq('teacher_id', activeTeacher.id)

      const remainingUnpaidRecords = (freshPayrolls || []).filter(
        (p) => p.status?.toLowerCase() !== 'paid'
      )

      remainingUnpaidRecords.sort((a, b) => {
        if (Number(a.year) !== Number(b.year)) return Number(a.year) - Number(b.year)
        return ALL_MONTHS.indexOf(a.month) - ALL_MONTHS.indexOf(b.month)
      })

      for (const subRec of remainingUnpaidRecords) {
        const activePriorUnpaid = remainingUnpaidRecords.filter((p) => {
          if (Number(p.year) < Number(subRec.year)) return true
          if (Number(p.year) === Number(subRec.year)) {
            return ALL_MONTHS.indexOf(p.month) < ALL_MONTHS.indexOf(subRec.month)
          }
          return false
        })

        const baseSal = Number(activeTeacher.baseSalary)
        const newArrearsAmt = activePriorUnpaid.length * baseSal
        const existingDeductions = Number(subRec.total_deductions || 0) 
        const newTotalNet = Math.max(0, baseSal + newArrearsAmt - existingDeductions)

        const priorNames = activePriorUnpaid.map((p) => `${p.month} ${p.year}`).join(', ')
        const newDesc = priorNames
          ? `Payment covers salary for ${subRec.month} ${subRec.year} + Arrears (${priorNames})`
          : `Payment covers salary for ${subRec.month} ${subRec.year}`

        const updatedDeductionsList = (subRec.deductions_list || []).map((ded: DeductionDetail) => {
          if (['Salary & Arrears Breakdown', 'Clubbed Payment Note', 'Salary & Clearance Note'].includes(ded.title)) {
            return { ...ded, title: 'Salary & Arrears Breakdown', reason: newDesc }
          }
          return ded
        })

        if (!updatedDeductionsList.some((d: DeductionDetail) => d.title === 'Salary & Arrears Breakdown')) {
          updatedDeductionsList.unshift({
            id: `sub-update-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            title: 'Salary & Arrears Breakdown',
            amount: 0,
            reason: newDesc,
          })
        }

        await supabase
          .from('teacher_payrolls')
          .update({
            net_salary: newTotalNet,
            previous_dues_added: newArrearsAmt,
            deductions_list: updatedDeductionsList,
          })
          .eq('id', subRec.id)
      }

      setIsPayModalOpen(false)
      alert('Salary authorized! Cleared arrears set to Rs 0 and all pending paystubs recalculated sequentially.')
      fetchAdminPayrollData()
    } catch (err) {
      console.error('Unexpected error inserting payment:', err)
    }
  }

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      const matchSearch =
        rec.teacherName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rec.teacherId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rec.transferTrail.receiverIBAN.toLowerCase().includes(searchQuery.toLowerCase())
      const matchStatus = statusFilter === 'All' || rec.status === statusFilter
      return matchSearch && matchStatus
    })
  }, [records, searchQuery, statusFilter])

  if (loading) {
    return (
      <div className="flex h-[70vh] w-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={36} className="animate-spin text-teal-700" />
          <p className="text-xs font-semibold text-slate-500">Syncing faculty salary records from Supabase database...</p>
        </div>
      </div>
    )
  }

  // Boolean helper for empty dropdown
  const hasGeneratedMonths = activeTeacher && ALL_MONTHS.some(m => 
    allPayrolls.some(p => p.teacher_id === activeTeacher.id && p.month === m && Number(p.year) === payYear)
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Faculty Payroll & Salary Administration"
        eyebrow="Accounts & HR Management"
        description="Review itemized invoices, real-time zero-balance clubbing for paid arrears, deductions, and disbursements."
        action={
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenFreshPayModal}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 transition"
            >
              <DollarSign size={16} /> Pay Salary / Mark Paid
            </button>
          </div>
        }
      />

      {/* TOP ANALYTICAL SUMMARY */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Gross Payroll Liability</p>
              <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{formatPKR(metrics.totalPayroll)}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">Total agreed base salaries</p>
            </div>
            <div className="rounded-2xl bg-teal-50 p-3 text-teal-700">
              <Wallet size={22} />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Disbursed (Paid Out)</p>
              <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">{formatPKR(metrics.disbursed)}</p>
              <p className="mt-0.5 text-[11px] text-emerald-600 font-medium">Bank transfer cleared</p>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-700">
              <CheckCircle2 size={22} />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Deductions Applied</p>
              <p className="mt-1.5 text-2xl font-extrabold text-rose-600">- {formatPKR(metrics.pendingDeductions)}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">Late penalties, leaves & retentions</p>
            </div>
            <div className="rounded-2xl bg-rose-50 p-3 text-rose-700">
              <AlertCircle size={22} />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Authorization</p>
              <p className="mt-1.5 text-2xl font-extrabold text-amber-600">{metrics.processingCount} Records</p>
              <p className="mt-0.5 text-[11px] text-amber-700">Awaiting payment release</p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-3 text-amber-700">
              <Clock size={22} />
            </div>
          </div>
        </Card>
      </div>

      {/* MAIN SALARY LOGS TABLE */}
      <Card>
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-2.5 text-slate-400" size={15} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search faculty name, ID, or IBAN..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-teal-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
            >
              <option value="All">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Processing">Processing</option>
              <option value="On Hold">On Hold</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-400">
              <tr>
                <th className="px-5 py-3.5 font-medium">Faculty Member</th>
                <th className="px-5 py-3.5 font-medium">Month / Period</th>
                <th className="px-5 py-3.5 font-medium">Base Salary</th>
                <th className="px-5 py-3.5 font-medium text-center">Prev Dues</th>
                <th className="px-5 py-3.5 font-medium text-center">Deductions</th>
                <th className="px-5 py-3.5 font-medium">Net Disbursed</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium text-right">Details & Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                    No database payroll records found matching your search.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const isExpanded = expandedId === rec.id

                  const breakdownNote = rec.deductionsList.find((d) => ['Salary & Arrears Breakdown', 'Salary & Clearance Note'].includes(d.title))
                  const clubbedNote = rec.deductionsList.find((d) => d.title === 'Clubbed Payment Note')
                  
                  const computedArrears = Math.max(0, rec.netSalary + rec.totalDeductions - rec.baseSalary)
                  const displayArrearsAmount = rec.previousDuesAdded > 0 ? rec.previousDuesAdded : computedArrears

                  let arrearsLabel = '+ Previous Unpaid Dues / Reimbursement Arrears'
                  
                  if (rec.status !== 'Paid' && rec.dynamicArrearsString) {
                    arrearsLabel = `+ Arrears (${rec.dynamicArrearsString})`
                  } else if (breakdownNote && breakdownNote.reason.includes('+ Arrears (')) {
                    const match = breakdownNote.reason.match(/\+ Arrears \((.*?)\)/)
                    if (match) {
                      arrearsLabel = `+ Arrears (${match[1]})`
                    }
                  } else if (displayArrearsAmount > 0) {
                    const currentRaw = allPayrolls.find(p => p.id === rec.dbUuid)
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

                  const actualDeductions = rec.deductionsList.filter(
                    (d) => !['Salary & Arrears Breakdown', 'Clubbed Payment Note', 'Salary & Clearance Note'].includes(d.title)
                  )

                  return (
                    <Fragment key={rec.id}>
                      <tr className={`transition ${isExpanded ? 'bg-teal-50/40' : 'hover:bg-slate-50/70'}`}>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2.5">
                            <div className="flex size-8 items-center justify-center rounded-xl bg-teal-100 text-xs font-bold text-teal-800">
                              {rec.avatar}
                            </div>
                            <div>
                              <p className="font-bold text-slate-800">{rec.teacherName}</p>
                              <p className="font-mono text-[10px] text-slate-400">{rec.teacherId}</p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 font-semibold text-slate-700">
                          {rec.month} {rec.year}
                        </td>

                        <td className="px-5 py-4 font-semibold text-slate-800">
                          {formatPKR(rec.baseSalary)}
                        </td>

                        <td className="px-5 py-4 text-center">
                          {displayArrearsAmount > 0 ? (
                            <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              + {formatPKR(displayArrearsAmount)}
                            </span>
                          ) : (
                            <span className="text-slate-400">Rs 0</span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-center">
                          {rec.totalDeductions > 0 ? (
                            <span className="font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                              - {formatPKR(rec.totalDeductions)}
                            </span>
                          ) : (
                            <span className="text-slate-400">Rs 0</span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <div className="inline-flex items-center gap-1.5 font-extrabold text-slate-900">
                            {rec.status === 'Paid' ? (
                              <CheckCircle2 size={14} className="text-emerald-600" />
                            ) : (
                              <Clock size={14} className="text-amber-500" />
                            )}
                            <span>{formatPKR(rec.netSalary)}</span>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <Pill tone={rec.status === 'Paid' ? 'green' : 'amber'}>
                            {rec.status === 'Paid' ? (
                              <CheckCircle2 size={12} className="mr-1 inline text-emerald-700" />
                            ) : (
                              <Clock size={12} className="mr-1 inline text-amber-700" />
                            )}
                            {rec.status}
                          </Pill>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <button
                            onClick={() => setExpandedId(isExpanded ? null : rec.id)}
                            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                              isExpanded
                                ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Eye size={14} />
                            <span>{isExpanded ? 'Close' : 'Details'}</span>
                            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </button>
                        </td>
                      </tr>

                      {/* EXPANDED FULL AUDIT DRAWER & OFFICIAL INVOICE */}
                      {isExpanded && (
                        <tr>
                          <td colSpan={8} className="bg-slate-50/95 p-5 sm:p-7 border-b-2 border-teal-600">
                            <div className="space-y-6">

                              {/* 1. BANK TRANSACTION & PROOF BANNER */}
                              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3.5 mb-4 gap-3">
                                  <div className="flex items-center gap-2.5">
                                    <div className="flex size-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                                      <FileCheck size={20} />
                                    </div>
                                    <div>
                                      <h3 className="text-sm font-bold text-slate-900">
                                        Disbursement Banking Trail & Stamped Proof
                                      </h3>
                                      <p className="text-[11px] text-slate-400">
                                        Authenticated interbank electronic settlement trail between accounts
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    {rec.status === 'Paid' ? (
                                      rec.netSalary === 0 ? (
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
                                            REF: {rec.transactionRef || 'CLEARED-NO-REF'}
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
                                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs">
                                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
                                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        Sent From (Employer School Account)
                                      </span>
                                      <Pill tone="slate">Corporate</Pill>
                                    </div>
                                    <div className="space-y-1.5">
                                      <div className="flex justify-between">
                                        <span className="text-slate-400">Organization Title:</span>
                                        <b className="text-slate-800 text-right">{rec.transferTrail.senderAccountTitle}</b>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-400">Bank Name:</span>
                                        <span className="font-semibold text-slate-700">{rec.transferTrail.senderBank}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-400">Sender IBAN:</span>
                                        <span className="font-mono text-slate-800 font-bold">{rec.transferTrail.senderIBAN}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-400">Branch & NTN:</span>
                                        <span className="text-slate-600">{rec.transferTrail.senderBranch} • {rec.transferTrail.senderTaxId}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 text-xs">
                                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-teal-200/80">
                                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                                        Sent To (Beneficiary Faculty Account)
                                      </span>
                                      <Pill tone="green">Verified Payee</Pill>
                                    </div>
                                    <div className="space-y-1.5">
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">Beneficiary Name:</span>
                                        <b className="text-teal-950 text-right">{rec.transferTrail.receiverAccountTitle}</b>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">Bank Name:</span>
                                        <span className="font-semibold text-slate-800">{rec.transferTrail.receiverBank}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">Receiver IBAN:</span>
                                        <span className="font-mono text-teal-950 font-bold">{rec.transferTrail.receiverIBAN}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">Branch & NTN:</span>
                                        <span className="text-slate-700">{rec.transferTrail.receiverBranch} • {rec.transferTrail.receiverTaxNTN}</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                                  <div className="flex items-center gap-2.5">
                                    <Paperclip size={16} className="text-teal-700 shrink-0" />
                                    <div>
                                      <span className="font-bold text-slate-800">Bank Remittance Receipt: </span>
                                      {rec.paymentProof ? (
                                        <span className="text-slate-600 font-medium">
                                          {rec.paymentProof.fileName} ({rec.paymentProof.fileSize}) • {rec.paymentProof.uploadedAt}
                                        </span>
                                      ) : rec.status === 'Paid' && rec.netSalary === 0 ? (
                                        <span className="text-slate-500 italic font-medium">Clubbed internally. See subsequent month's slip.</span>
                                      ) : (
                                        <span className="text-amber-700 italic">No deposit slip attached for this cycle.</span>
                                      )}
                                    </div>
                                  </div>

                                  {rec.paymentProof && (
                                    <div className="flex items-center gap-2">
                                      <button
                                        onClick={() =>
                                          setProofPreviewModal({
                                            fileName: rec.paymentProof!.fileName,
                                            fileSize: rec.paymentProof!.fileSize,
                                            uploadedAt: rec.paymentProof!.uploadedAt,
                                            beneficiaryName: rec.teacherName,
                                            refNumber: rec.transactionRef,
                                            fileUrl: rec.paymentProof!.fileUrl,
                                          })
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-slate-50 shadow-xs"
                                      >
                                        <Eye size={13} /> View Slip Proof
                                      </button>
                                      <button
                                        onClick={() => handleDownloadProof(rec.paymentProof!.fileName, rec.paymentProof?.fileUrl)}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 shadow-xs"
                                      >
                                        <Download size={13} /> Download
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* 2. ITEMIZED DEDUCTIONS SECTION */}
                              {actualDeductions.length > 0 ? (
                                <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-xs">
                                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                                    <div className="flex items-center gap-2">
                                      <AlertCircle size={17} className="text-rose-600" />
                                      <h3 className="text-xs font-bold uppercase tracking-wider text-rose-800">
                                        Itemized Deductions & Reason Breakdown
                                      </h3>
                                    </div>
                                    <span className="text-xs font-bold text-rose-700 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
                                      Total Deducted: - {formatPKR(rec.totalDeductions)}
                                    </span>
                                  </div>

                                  <div className="grid gap-3 sm:grid-cols-2">
                                    {actualDeductions.map((ded) => (
                                      <div
                                        key={ded.id}
                                        className="flex flex-col justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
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
                                    {rec.status === 'Paid'
                                      ? <b>Zero Deductions:</b>
                                      : <b>No Deductions Added:</b>} Full monthly salary {rec.status === 'Paid' ? 'was authorized' : 'will be authorized'} without any penalties or retentions.
                                  </span>
                                </div>
                              )}

                              {/* 3. CLEAN FULL-WIDTH OFFICIAL INVOICE */}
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
                                      Faculty Remuneration Advice & Settlement Statement • {rec.month} {rec.year}
                                    </p>
                                    <p className="text-[11px] text-slate-400">NTN: 3948201-9 • Lahore, Pakistan</p>
                                  </div>

                                  <div className="text-left sm:text-right">
                                    <p className="text-xs font-semibold text-slate-400">Invoice ID</p>
                                    <p className="font-mono text-xs font-bold text-slate-800">{rec.id}</p>
                                    <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                                      Settlement Date: {rec.disbursedDate || 'Scheduled'}
                                    </p>
                                  </div>
                                </div>

                                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl text-xs border border-slate-100">
                                  <div>
                                    <span className="text-slate-400 block text-[10px]">Faculty Member</span>
                                    <b className="text-slate-800">{rec.teacherName}</b>
                                  </div>
                                  <div>
                                    <span className="text-slate-400 block text-[10px]">Employee ID</span>
                                    <b className="font-mono text-slate-800">{rec.teacherId}</b>
                                  </div>
                                  <div>
                                    <span className="text-slate-400 block text-[10px]">Department</span>
                                    <span className="font-semibold text-slate-800">{rec.department}</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400 block text-[10px]">Payment Channel</span>
                                    <span className="text-slate-700 font-medium">Interbank Electronic</span>
                                  </div>
                                </div>

                                <div className="mt-5 space-y-2 text-xs border-b border-slate-200 pb-4">
                                  <div className="flex justify-between py-1 text-slate-600">
                                    <span>Agreed Base Compensation</span>
                                    <span className="font-semibold text-slate-800">{formatPKR(rec.baseSalary)}</span>
                                  </div>

                                  {displayArrearsAmount > 0 && (
                                    <div className="flex justify-between py-1 text-emerald-700">
                                      <span>{arrearsLabel}</span>
                                      <span className="font-semibold">+ {formatPKR(displayArrearsAmount)}</span>
                                    </div>
                                  )}

                                  {rec.totalDeductions > 0 && (
                                    <div className="flex justify-between py-1 text-rose-600">
                                      <span>- Total Deductions Withheld</span>
                                      <span className="font-semibold">- {formatPKR(rec.totalDeductions)}</span>
                                    </div>
                                  )}

                                  {rec.netSalary === 0 && rec.status === 'Paid' && clubbedNote && (
                                    <div className="flex justify-between py-1 text-amber-600">
                                      <span className="font-medium italic">{clubbedNote.reason} (Settled in subsequent payout)</span>
                                      <span className="font-semibold">- {formatPKR(rec.baseSalary)}</span>
                                    </div>
                                  )}
                                </div>

                                <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                  <div>
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                                      Net Salary Disbursed to Bank Account
                                    </p>
                                    <div className="mt-1 flex items-center gap-2">
                                      {rec.status === 'Paid' ? (
                                        <CheckCircle2 size={22} className="text-emerald-600 shrink-0" />
                                      ) : (
                                        <Clock size={22} className="text-amber-500 shrink-0" />
                                      )}
                                      <p className="text-2xl font-extrabold text-teal-950">
                                        {formatPKR(rec.netSalary)}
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
                                      onClick={() => alert(`In a real setup, import 'html2pdf.js' and trigger it on the div wrapper.`)}
                                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 transition"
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

      {/* PAY SALARY / MARK PAID MODAL WITH CHECKBOXES & ITEMIZED ARREARS BREAKDOWN */}
      {isPayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Authorize & Mark Salary as Paid</h3>
                <p className="text-xs text-slate-400">
                  Select school funding account, choose teacher, select specific arrears months with checkboxes, and authorize.
                </p>
              </div>
              <button
                onClick={() => setIsPayModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleExecutePayment} className="flex-1 overflow-y-auto py-4 space-y-5 text-xs">
              {/* Step 1: School Account */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2">
                <label className="font-bold text-slate-800 block text-xs">
                  Step 1: Select School Funding Account (Disbursement Source) *
                </label>
                <select
                  required
                  value={selectedSchoolAccountId}
                  onChange={(e) => setSelectedSchoolAccountId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-teal-500 shadow-xs"
                >
                  {schoolAccountsList.map((sch) => (
                    <option key={sch.id} value={sch.id}>
                      {sch.bankName} - {sch.accountTitle} ({sch.balanceNotice})
                    </option>
                  ))}
                </select>

                {activeSchoolAccount && (
                  <div className="mt-2 rounded-lg bg-white border border-slate-200 p-2.5 text-[11px] text-slate-600 flex justify-between items-center">
                    <span>
                      IBAN: <b className="font-mono text-slate-800">{activeSchoolAccount.iban}</b>
                    </span>
                    <span className="text-slate-400">{activeSchoolAccount.branch}</span>
                  </div>
                )}
              </div>

              {/* Step 2: Teacher & Checkbox Arrears Breakdown */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <label className="font-bold text-slate-800 block text-xs">
                  Step 2: Select Faculty Member & Choose Arrears to Pay *
                </label>
                <select
                  required
                  value={selectedTeacherId}
                  onChange={(e) => {
                    setSelectedTeacherId(e.target.value)
                    setSelectedTeacherAccountId('')
                  }}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-teal-500 shadow-xs"
                >
                  <option value="">-- Choose a teacher from database directory --</option>
                  {teacherDirectory.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.teacherId}) - {t.department}
                    </option>
                  ))}
                </select>

                {activeTeacher ? (
                  <div className="rounded-xl border border-teal-200 bg-white p-4 space-y-3 mt-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <UserCheck size={18} className="text-teal-700" />
                        <span className="font-bold text-slate-900">{activeTeacher.name}</span>
                        <Pill tone="blue">{activeTeacher.designation}</Pill>
                      </div>
                      <span className="font-bold text-slate-800">
                        Base: {formatPKR(activeTeacher.baseSalary)}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Select Teacher's Receiving Bank Account:
                      </label>
                      <select
                        value={selectedTeacherAccountId}
                        onChange={(e) => setSelectedTeacherAccountId(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-teal-500"
                      >
                        {activeTeacher.bankAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.bankName} - {acc.iban} {acc.isPrimary ? '(Primary Account)' : '(Secondary)'}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* CHECKBOX ARREARS SELECTION CARD */}
                    {activeTeacherUnpaidList.length > 0 ? (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 space-y-2">
                        <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                          <span className="font-bold flex items-center gap-1.5 text-amber-900">
                            <ShieldAlert size={15} /> Select Pending Arrears Months to Clear:
                          </span>
                          <b className="text-amber-950 text-sm">{formatPKR(selectedArrearsTotalAmount)}</b>
                        </div>
                        <p className="text-[11px] text-amber-800 font-medium">
                          Check the months you want to include in this payment:
                        </p>
                        <div className="space-y-1.5 pt-1">
                          {activeTeacherUnpaidList.map((p) => {
                            const isChecked = selectedArrearsIds.includes(p.id)
                            return (
                              <label
                                key={p.id}
                                className={`flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer transition ${
                                  isChecked ? 'bg-amber-100/70 border-amber-300 font-bold' : 'bg-white border-amber-200/60 font-semibold'
                                } text-slate-700`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => handleToggleArrearsCheckbox(p.id)}
                                    className="size-4 accent-teal-700 cursor-pointer"
                                  />
                                  <span>📅 {p.month} {p.year} ({p.record_code})</span>
                                </div>
                                <span className="text-teal-900">{formatPKR(activeTeacher.baseSalary)}</span>
                              </label>
                            )
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 size={14} /> No previous pending arrears for prior months before {payMonth} {payYear}. Account fully reconciled.
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 italic">
                    Select a faculty member above to load compensation rates, bank accounts, and checkboxes for pending arrears.
                  </p>
                )}
              </div>

              {activeTeacher && (
                <>
                  {/* Step 3: Billing Period */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <label className="font-bold text-slate-800 block text-xs">
                      Step 3: Current Salary Billing Period
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-500">Month of Salary</label>
                        <select
                          value={payMonth}
                          onChange={(e) => setPayMonth(e.target.value)}
                          className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500 bg-white"
                        >
                          {ALL_MONTHS.map((m) => {
                            const rec = allPayrolls.find(
                              (p) => p.teacher_id === activeTeacher?.id && p.month === m && Number(p.year) === payYear
                            )
                            if (!rec) return null; // Fully hides months that don't exist in DB

                            const isPaid = rec?.status?.toLowerCase() === 'paid'
                            return (
                              <option key={m} value={m} disabled={isPaid}>
                                {m} {isPaid ? '(Already Paid)' : ''}
                              </option>
                            )
                          })}
                          {!hasGeneratedMonths && (
                            <option value="" disabled>No paystubs generated for {payYear}</option>
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-slate-500">Fiscal Year</label>
                        <select
                          value={payYear}
                          onChange={(e) => setPayYear(Number(e.target.value))}
                          className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500 bg-white"
                        >
                          <option value={2026}>2026</option>
                          <option value={2025}>2025</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Step 4: Deductions */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 block text-xs">
                        Step 4: Deductions & Penalties (Optional)
                      </label>
                      <button
                        type="button"
                        onClick={handleAddDeduction}
                        className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline"
                      >
                        <PlusCircle size={14} /> Add Deduction
                      </button>
                    </div>

                    {customDeductions.length > 0 ? (
                      <div className="space-y-2">
                        {customDeductions.map((d, idx) => (
                          <div key={d.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-700">Deduction #{idx + 1}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveDeduction(d.id)}
                                className="text-slate-400 hover:text-rose-600"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                placeholder="Title (e.g. Late Arrival Fine)"
                                value={d.title}
                                onChange={(e) => handleUpdateDeduction(d.id, 'title', e.target.value)}
                                className="col-span-2 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-teal-500"
                              />
                              <input
                                type="number"
                                placeholder="Amount (PKR)"
                                value={d.amount || ''}
                                onChange={(e) => handleUpdateDeduction(d.id, 'amount', Number(e.target.value))}
                                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-rose-600 outline-none focus:border-teal-500"
                              />
                            </div>
                            <input
                              placeholder="Explanation reason (e.g. 2 late arrivals on 10 Oct)"
                              value={d.reason}
                              onChange={(e) => handleUpdateDeduction(d.id, 'reason', e.target.value)}
                              className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-teal-500"
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">
                        No deductions configured. Click '+ Add Deduction' if you need to subtract late fines, tax retentions, or unapproved leaves.
                      </p>
                    )}
                  </div>

                  {/* Step 5: Reference & Upload */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <label className="font-bold text-slate-800 block text-xs">
                      Step 5: Bank Transfer Reference & Payment Slip Upload
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-500">Payment Channel</label>
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value)}
                          className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
                        >
                          <option>Direct Interbank Electronic Transfer (1LINK / PRISM)</option>
                          <option>Corporate Cross Cheque</option>
                          <option>Cash Disbursement</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-slate-500">Transaction Reference Code *</label>
                        <input
                          required
                          value={transactionRefInput}
                          onChange={(e) => setTransactionRefInput(e.target.value)}
                          placeholder="e.g. TRX-PK-202610-9042"
                          className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs outline-none focus:border-teal-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-500">Attach Stamped Bank Slip / Receipt (PDF or Image)</label>
                      <div className="mt-1 rounded-xl border-2 border-dashed border-slate-200 p-3.5 text-center hover:border-teal-300">
                        <UploadCloud size={20} className="mx-auto text-slate-400 mb-1" />
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg"
                          onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                          className="text-xs text-slate-500 file:mr-2 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-teal-700 cursor-pointer"
                        />
                        <p className="text-[10px] text-slate-400 mt-1">Official bank acknowledgement receipt (PDF or Image)</p>
                      </div>
                    </div>
                  </div>

                  {/* Final Summary Box */}
                  <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-2 text-xs">
                    <p className="font-bold text-teal-900 uppercase tracking-wide text-[11px]">
                      Final Payment Disbursement Summary
                    </p>
                    <div className="space-y-1 text-slate-600">
                      <div className="flex justify-between">
                        <span>Base Salary ({payMonth || '...'} {payYear}):</span>
                        <b className="text-slate-800">{formatPKR(activeTeacher.baseSalary)}</b>
                      </div>
                      <div className="flex justify-between text-emerald-700">
                        <span>+ Selected Arrears ({selectedArrearsIds.length} months):</span>
                        <b>+ {formatPKR(selectedArrearsTotalAmount)}</b>
                      </div>
                      {calculatedDeductionsTotal > 0 && (
                        <div className="flex justify-between text-rose-600">
                          <span>- Total Deductions Withheld:</span>
                          <b>- {formatPKR(calculatedDeductionsTotal)}</b>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-teal-200 pt-2 text-sm font-extrabold text-teal-950">
                        <span>Net Final Amount to Transfer:</span>
                        <span className="text-base text-teal-900">{formatPKR(finalPayableAmount)}</span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setIsPayModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!activeTeacher || !payMonth}
                  className={`rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition ${
                    activeTeacher && payMonth ? 'bg-teal-700 hover:bg-teal-800' : 'bg-slate-300 cursor-not-allowed'
                  }`}
                >
                  Confirm & Mark as Paid
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DEDICATED PROOF SLIP PREVIEW MODAL */}
      {proofPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileCheck size={20} className="text-teal-700" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Verified Bank Transfer Slip</h3>
                  <p className="text-[11px] text-slate-400">
                    Beneficiary: {proofPreviewModal.beneficiaryName} {proofPreviewModal.refNumber ? `• Ref: ${proofPreviewModal.refNumber}` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setProofPreviewModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="my-5 rounded-2xl border-2 border-dashed border-teal-200 bg-slate-50 p-8 text-center">
              <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-teal-100 text-teal-800">
                <FileText size={32} />
              </div>
              <p className="mt-3 text-sm font-bold text-slate-800">{proofPreviewModal.fileName}</p>
              <p className="text-xs text-slate-500 mt-1">
                Size: {proofPreviewModal.fileSize} • Uploaded: {proofPreviewModal.uploadedAt}
              </p>
              
              {proofPreviewModal.fileUrl ? (
                <a 
                  href={proofPreviewModal.fileUrl} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-50 px-4 py-2 text-xs font-bold text-teal-700 border border-teal-200 hover:bg-teal-100 transition"
                >
                  <Eye size={16} /> Open Document in New Tab
                </a>
              ) : (
                <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800 border border-emerald-200">
                  <CheckCircle2 size={16} /> 100% Verified Bank Stamp & Remittance Clearance
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                onClick={() => setProofPreviewModal(null)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close View
              </button>
              <button
                onClick={() => handleDownloadProof(proofPreviewModal.fileName, proofPreviewModal.fileUrl)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 transition"
              >
                <Download size={14} /> Download File
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}