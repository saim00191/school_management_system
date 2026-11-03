'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import bcrypt from 'bcryptjs'
import {
  User,
  Mail,
  Phone,
  BadgeCheck,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Shield,
  HeartHandshake,
  CreditCard,
  Lock,
  Calendar,
  Briefcase,
  Plus,
  Trash2,
  Check,
  KeyRound,
  ShieldCheck,
  Unlock
} from 'lucide-react'
import { Card, PageHeader } from '@/components/teacher-portal/shell'
import { supabase } from '@/lib/supabase'

interface LoggedInTeacher {
  id: string
  emp_code: string
  name: string
}

interface BankAccount {
  bank_name: string
  account_title: string
  account_number: string
  iban: string
  is_primary: boolean
}

interface TeacherProfile {
  id: string
  emp_code: string
  full_name: string
  official_email: string
  phone: string
  assigned_department: string
  current_address: string
  emergency_contact_phone: string
  emergency_contact_person: string
  emergency_contact_relation: string
  highest_qualification: string
  specialization: string
  employment_type: string
  date_of_joining: string
  probation_status: string
  photo_url: string
  last_login?: string
}

export default function TeacherProfilePage() {
  const [loading, setLoading] = useState(true)
  const [savingPersonal, setSavingPersonal] = useState(false)
  const [savingBanks, setSavingBanks] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [profile, setProfile] = useState<TeacherProfile>({
    id: '',
    emp_code: '',
    full_name: '',
    official_email: '',
    phone: '',
    assigned_department: '',
    current_address: '',
    emergency_contact_phone: '',
    emergency_contact_person: '',
    emergency_contact_relation: '',
    highest_qualification: '',
    specialization: '',
    employment_type: '',
    date_of_joining: '',
    probation_status: '',
    photo_url: '',
    last_login: 'Never'
  })

  // Multiple Bank Accounts State
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([
    { bank_name: '', account_title: '', account_number: '', iban: '', is_primary: true }
  ])

  // Progressive Password Security Flow State
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [totpDigits, setTotpDigits] = useState(['', '', '', '', '', ''])
  
  const [isCurrentVerified, setIsCurrentVerified] = useState(false)
  const [isTotpVerified, setIsTotpVerified] = useState(false)
  const [isProcessingSecurity, setIsProcessingSecurity] = useState(false)
  const [passwordSuccess, setPasswordSuccess] = useState(false)
  
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  // Resolve logged-in teacher session
  const resolveTeacherSession = useCallback((): LoggedInTeacher | null => {
    if (typeof window === "undefined") return null;

    const candidateKeys = ["current_teacher", "teacher", "teacher_session", "user", "auth_teacher"];
    let raw: string | null = null;
    for (const key of candidateKeys) {
      const val = localStorage.getItem(key);
      if (val) {
        raw = val;
        break;
      }
    }

    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw);
      return {
        id: parsed.id || parsed.teacher_id || "",
        emp_code: parsed.emp_code || parsed.empCode || parsed.teacher_code || "",
        name: parsed.full_name || parsed.name || parsed.teacher || parsed.username || "",
      };
    } catch {
      return null;
    }
  }, []);

  // Fetch teacher profile
  const fetchProfile = useCallback(async (teacherId: string) => {
    try {
      setLoading(true)
      setErrorMsg(null)

      const { data: teacherData, error: teacherErr } = await supabase
        .from('teachers')
        .select('*')
        .eq('id', teacherId)
        .single()

      if (teacherErr) throw teacherErr

      let fetchedLastLogin = 'Never'
      try {
        const { data: credData, error: credErr } = await supabase
          .from('teacher_credentials') // <-- UPDATED to 's'
          .select('last_login')
          .eq('teacher_id', teacherId)
          .maybeSingle()
        
        if (!credErr && credData?.last_login) {
          fetchedLastLogin = new Date(credData.last_login).toLocaleString()
        }
      } catch (e) {
        console.warn('Teacher credentials table fetch warning', e)
      }

      if (teacherData) {
        setProfile({
          id: teacherData.id || '',
          emp_code: teacherData.emp_code || 'N/A',
          full_name: teacherData.full_name || '',
          official_email: teacherData.official_email || '',
          phone: teacherData.phone || '',
          assigned_department: teacherData.assigned_department || 'General Faculty',
          current_address: teacherData.current_address || '',
          emergency_contact_phone: teacherData.emergency_contact_phone || '',
          emergency_contact_person: teacherData.emergency_contact_person || '',
          emergency_contact_relation: teacherData.emergency_contact_relation || '',
          highest_qualification: teacherData.highest_qualification || 'N/A',
          specialization: teacherData.specialization || 'N/A',
          employment_type: teacherData.employment_type || 'Full Time',
          date_of_joining: teacherData.date_of_joining || 'N/A',
          probation_status: teacherData.probation_status || 'N/A',
          photo_url: teacherData.photo_url || '',
          last_login: fetchedLastLogin
        })

        if (teacherData.bank_account_number || teacherData.bank_name) {
          setBankAccounts([{
            bank_name: teacherData.bank_name || '',
            account_title: teacherData.bank_account_title || '',
            account_number: teacherData.bank_account_number || '',
            iban: teacherData.iban || '',
            is_primary: true
          }])
        }
      }
    } catch (err: unknown) {
      console.error('Error fetching profile:', err)
      setErrorMsg('Failed to load profile details from database.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const sessionTeacher = resolveTeacherSession()
    if (sessionTeacher && sessionTeacher.id) {
      fetchProfile(sessionTeacher.id)
    } else {
      setLoading(false)
      setErrorMsg('No active teacher session found. Please log in again.')
    }
  }, [resolveTeacherSession, fetchProfile])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setProfile((prev) => ({ ...prev, [name]: value }))
  }

  const handleBankChange = (index: number, field: keyof BankAccount, value: string | boolean) => {
    const updated = [...bankAccounts]
    updated[index] = { ...updated[index], [field]: value }
    setBankAccounts(updated)
  }

  const addBankAccount = () => {
    setBankAccounts([...bankAccounts, { bank_name: '', account_title: '', account_number: '', iban: '', is_primary: false }])
  }

  const removeBankAccount = (index: number) => {
    if (bankAccounts.length === 1) {
      setErrorMsg('At least one bank account entry is required.')
      return
    }
    setBankAccounts(bankAccounts.filter((_, i) => i !== index))
  }

  const markAsPrimary = (index: number) => {
    const updated = bankAccounts.map((acc, i) => ({
      ...acc,
      is_primary: i === index
    }))
    setBankAccounts(updated)
  }

  const handleSavePersonal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile.id) return

    try {
      setSavingPersonal(true)
      setErrorMsg(null)
      setSuccessMsg(null)

      const { error } = await supabase
        .from('teachers')
        .update({
          phone: profile.phone,
          current_address: profile.current_address,
          emergency_contact_phone: profile.emergency_contact_phone,
          emergency_contact_person: profile.emergency_contact_person,
          emergency_contact_relation: profile.emergency_contact_relation,
          photo_url: profile.photo_url,
          updated_at: new Date().toISOString()
        })
        .eq('id', profile.id)

      if (error) throw error

      setSuccessMsg('Personal details updated successfully!')
      setTimeout(() => setSuccessMsg(null), 4000)
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || 'Failed to update personal details.')
    } finally {
      setSavingPersonal(false)
    }
  }

  const handleSaveBanks = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile.id) return

    try {
      setSavingBanks(true)
      setErrorMsg(null)
      setSuccessMsg(null)

      const primary = bankAccounts.find(b => b.is_primary) || bankAccounts[0]

      const { error } = await supabase
        .from('teachers')
        .update({
          bank_name: primary?.bank_name || '',
          bank_account_title: primary?.account_title || '',
          bank_account_number: primary?.account_number || '',
          iban: primary?.iban || '',
          updated_at: new Date().toISOString()
        })
        .eq('id', profile.id)

      if (error) throw error

      setSuccessMsg('Bank accounts saved successfully! (Primary account synced)')
      setTimeout(() => setSuccessMsg(null), 4000)
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || 'Failed to save bank accounts.')
    } finally {
      setSavingBanks(false)
    }
  }

  // ==========================================
  // PROGRESSIVE SECURITY & PASSWORD FLOW
  // ==========================================

  const handleTotpChange = (value: string, index: number) => {
    if (isNaN(Number(value))) return
    const newDigits = [...totpDigits]
    newDigits[index] = value
    setTotpDigits(newDigits)

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace' && !totpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  // Step 1: Verify Current Password from DB (Hash Comparison)
  const handleVerifyCurrentPassword = async () => {
    if (!currentPassword) {
      setErrorMsg('Please enter your current password.')
      return
    }

    try {
      setIsProcessingSecurity(true)
      setErrorMsg(null)

      const { data, error } = await supabase
        .from('teacher_credentials') // <-- UPDATED to 's'
        .select('password_hash, encrypted_password')
        .eq('teacher_id', profile.id)
        .maybeSingle()

      if (error || !data) {
        throw new Error('Account credentials not found in database.')
      }

      const storedHash = data.password_hash || data.encrypted_password
      
      const isMatch = await bcrypt.compare(currentPassword, storedHash)
      
      if (!isMatch) {
        throw new Error('Incorrect current password. Please try again.')
      }

      setIsCurrentVerified(true) 
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || 'Password verification failed.')
    } finally {
      setIsProcessingSecurity(false)
    }
  }

  // Step 2: REAL API TOTP Verification
  const handleVerifyTotp = async () => {
    const code = totpDigits.join('')
    if (code.length < 6) {
      setErrorMsg('Please enter the complete 6-digit authenticator code.')
      return
    }

    try {
      setIsProcessingSecurity(true)
      setErrorMsg(null)

      const response = await fetch('/api/auth/teacher-2fa/verify-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacherId: profile.id, code })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to verify authenticator code.')
      }

      setIsTotpVerified(true) 
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || 'Invalid authenticator code.')
    } finally {
      setIsProcessingSecurity(false)
    }
  }

  // Step 3: Hash and Save New Password
  const handleSaveNewPassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.')
      return
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('New passwords do not match.')
      return
    }

    try {
      setIsProcessingSecurity(true)
      setErrorMsg(null)

      const salt = await bcrypt.genSalt(10)
      const hashedNewPassword = await bcrypt.hash(newPassword, salt)
      const nowIso = new Date().toISOString()

      const { error } = await supabase
        .from('teacher_credentials') // <-- UPDATED to 's'
        .update({
          password_hash: hashedNewPassword,
          encrypted_password: hashedNewPassword,
          updated_at: nowIso
        })
        .eq('teacher_id', profile.id)

      if (error) throw error

      setPasswordSuccess(true)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setTotpDigits(['', '', '', '', '', ''])

      setTimeout(() => {
        setPasswordSuccess(false)
        setIsCurrentVerified(false)
        setIsTotpVerified(false)
      }, 4000)

    } catch (err: unknown) {
      setErrorMsg((err as Error).message || 'Failed to update password in database.')
    } finally {
      setIsProcessingSecurity(false)
    }
  }

  const handleSecurityFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!isCurrentVerified) {
      handleVerifyCurrentPassword()
    } else if (!isTotpVerified) {
      handleVerifyTotp()
    } else {
      handleSaveNewPassword()
    }
  }

  const resetSecurityFlow = () => {
    setIsCurrentVerified(false)
    setIsTotpVerified(false)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setTotpDigits(['', '', '', '', '', ''])
    setErrorMsg(null)
  }

  return (
    <>
      <PageHeader
        title="Teacher Profile & Account Settings"
        description="Manage your personal info, bank accounts, security, and credentials."
      />

      {errorMsg && (
        <div className="mb-6 flex items-center gap-2 rounded-xl bg-rose-50 p-4 text-xs font-semibold text-rose-700 border border-rose-200 shadow-sm">
          <AlertCircle size={16} /> {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="mb-6 flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-xs font-semibold text-emerald-700 border border-emerald-200 shadow-sm">
          <CheckCircle2 size={16} /> {successMsg}
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="animate-spin text-teal-700" size={36} />
        </div>
      ) : (
        <div className="space-y-6">
          
          <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
            
            <Card className="p-6 flex flex-col items-center text-center">
              <div className="relative size-28 rounded-full bg-slate-100 border-2 border-teal-600 overflow-hidden shadow-md mb-4 flex items-center justify-center">
                {profile.photo_url ? (
                  <img src={profile.photo_url} alt="Profile Avatar" className="size-full object-cover" />
                ) : (
                  <User size={48} className="text-slate-400" />
                )}
              </div>

              <h2 className="text-lg font-bold text-slate-900">{profile.full_name || 'Faculty Member'}</h2>
              <p className="text-xs font-semibold text-teal-700 mt-0.5">{profile.assigned_department}</p>
              
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600 font-mono">
                <BadgeCheck size={14} className="text-teal-600" /> ID: {profile.emp_code}
              </div>

              <div className="w-full border-t border-slate-100 mt-6 pt-6 text-left space-y-3 text-xs">
                <div className="flex items-center gap-2 text-slate-600 truncate">
                  <Mail size={16} className="text-slate-400 shrink-0" />
                  <span className="truncate">{profile.official_email || 'No email provided'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Phone size={16} className="text-slate-400 shrink-0" />
                  <span>{profile.phone || 'No phone number'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Briefcase size={16} className="text-slate-400 shrink-0" />
                  <span>{profile.employment_type} ({profile.probation_status})</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Calendar size={16} className="text-slate-400 shrink-0" />
                  <span>Joined: {profile.date_of_joining || 'N/A'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Shield size={16} className="text-slate-400 shrink-0" />
                  <span>Last Login: <span className="font-mono">{profile.last_login}</span></span>
                </div>
              </div>
            </Card>

            <Card className="p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3 mb-5 flex items-center gap-2">
                  <User size={16} className="text-teal-700" /> Personal & Emergency Information
                </h3>

                <form onSubmit={handleSavePersonal} id="personal-form" className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-semibold text-slate-600">Full Name (Official)</label>
                      <input
                        type="text"
                        disabled
                        value={profile.full_name}
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 cursor-not-allowed outline-none"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-600">Employee Code</label>
                      <input
                        type="text"
                        disabled
                        value={profile.emp_code}
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 cursor-not-allowed outline-none font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-semibold text-slate-600">Official Email</label>
                      <input
                        type="email"
                        disabled
                        value={profile.official_email}
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 cursor-not-allowed outline-none"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-600">Phone Number <span className="text-teal-600">*</span></label>
                      <input
                        type="text"
                        name="phone"
                        value={profile.phone}
                        onChange={handleChange}
                        placeholder="e.g. +92 300 1234567"
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-slate-600">Profile Photo URL</label>
                    <input
                      type="text"
                      name="photo_url"
                      value={profile.photo_url}
                      onChange={handleChange}
                      placeholder="Paste direct image link"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-600">Current Residential Address</label>
                    <textarea
                      name="current_address"
                      value={profile.current_address}
                      onChange={handleChange}
                      rows={2}
                      placeholder="Enter your current address"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 resize-none"
                    />
                  </div>

                  <div className="border-t border-slate-100 pt-4 mt-4">
                    <h4 className="font-bold text-slate-700 mb-3 flex items-center gap-1.5">
                      <HeartHandshake size={15} className="text-teal-600" /> Emergency Contact Details
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="font-semibold text-slate-600">Contact Person</label>
                        <input
                          type="text"
                          name="emergency_contact_person"
                          value={profile.emergency_contact_person}
                          onChange={handleChange}
                          placeholder="Name"
                          className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-600">Relation</label>
                        <input
                          type="text"
                          name="emergency_contact_relation"
                          value={profile.emergency_contact_relation}
                          onChange={handleChange}
                          placeholder="e.g. Spouse"
                          className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-600">Emergency Phone</label>
                        <input
                          type="text"
                          name="emergency_contact_phone"
                          value={profile.emergency_contact_phone}
                          onChange={handleChange}
                          placeholder="Phone number"
                          className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500"
                        />
                      </div>
                    </div>
                  </div>
                </form>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="submit"
                  form="personal-form"
                  disabled={savingPersonal}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                >
                  {savingPersonal ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                  <span>Save Personal Info</span>
                </button>
              </div>
            </Card>

          </div>

          {/* FULL-WIDTH SECTION: BANK ACCOUNTS */}
          <Card className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-3 mb-5 gap-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <CreditCard size={16} className="text-teal-700" /> Bank Account Details & Salary Disbursement
              </h3>
              <button
                type="button"
                onClick={addBankAccount}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100 self-start sm:self-auto cursor-pointer shadow-sm"
              >
                <Plus size={14} /> Add Another Bank Account
              </button>
            </div>

            <form onSubmit={handleSaveBanks} className="space-y-6 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bankAccounts.map((acc, index) => (
                  <div key={index} className={`rounded-2xl border ${acc.is_primary ? 'border-teal-300 bg-teal-50/20' : 'border-slate-200 bg-slate-50/50'} p-5 space-y-4 relative shadow-xs transition-colors`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-700 text-sm">Account #{index + 1}</span>
                        {acc.is_primary && (
                          <span className="bg-teal-100 text-teal-700 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">Primary</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {!acc.is_primary && (
                          <button
                            type="button"
                            onClick={() => markAsPrimary(index)}
                            className="text-[11px] font-bold text-slate-500 hover:text-teal-600 underline cursor-pointer"
                          >
                            Set as Primary
                          </button>
                        )}
                        {bankAccounts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeBankAccount(index)}
                            className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer bg-white rounded-lg shadow-sm border border-slate-100"
                            title="Remove Account"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-semibold text-slate-600">Bank Name</label>
                        <input
                          type="text"
                          value={acc.bank_name}
                          onChange={(e) => handleBankChange(index, 'bank_name', e.target.value)}
                          placeholder="e.g. Meezan Bank"
                          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-teal-500"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-600">Account Title</label>
                        <input
                          type="text"
                          value={acc.account_title}
                          onChange={(e) => handleBankChange(index, 'account_title', e.target.value)}
                          placeholder="Account Holder Name"
                          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-teal-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-semibold text-slate-600">Account Number</label>
                        <input
                          type="text"
                          value={acc.account_number}
                          onChange={(e) => handleBankChange(index, 'account_number', e.target.value)}
                          placeholder="Account Number"
                          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-teal-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-600">IBAN</label>
                        <input
                          type="text"
                          value={acc.iban}
                          onChange={(e) => handleBankChange(index, 'iban', e.target.value)}
                          placeholder="PK00MEZN..."
                          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-teal-500 font-mono"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={savingBanks}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                >
                  {savingBanks ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                  <span>Save Bank Accounts</span>
                </button>
              </div>
            </form>
          </Card>

          {/* FULL-WIDTH SECTION: SECURE PROGRESSIVE PASSWORD CHANGE */}
          <Card className="p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-5">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Lock size={16} className="text-teal-700" /> Account Security & Password Change
              </h3>
              {isCurrentVerified && !passwordSuccess && (
                <button
                  type="button"
                  onClick={resetSecurityFlow}
                  className="text-xs text-rose-500 hover:text-rose-700 font-semibold cursor-pointer underline"
                >
                  Cancel & Reset
                </button>
              )}
            </div>

            {passwordSuccess ? (
              <div className="py-12 text-center space-y-4 max-w-lg mx-auto animate-in zoom-in-95 duration-300">
                <div className="mx-auto size-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-inner">
                  <Check size={32} />
                </div>
                <h4 className="font-black text-slate-900 text-xl tracking-tight">Password Updated!</h4>
                <p className="text-sm font-medium text-slate-500">Your account credentials and update timestamps have been saved securely in the database.</p>
              </div>
            ) : (
              <form onSubmit={handleSecurityFormSubmit} className="space-y-6 text-xs">
                
                <div className="max-w-md relative">
                  <label className="font-semibold text-slate-600">Current Password</label>
                  <div className="relative mt-1.5">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      disabled={isCurrentVerified}
                      placeholder="Enter your current active password"
                      className="h-11 w-full rounded-xl border border-slate-200 px-3 pr-10 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 disabled:opacity-50 disabled:bg-slate-50 disabled:cursor-not-allowed transition-all"
                    />
                    {isCurrentVerified && (
                      <CheckCircle2 size={18} className="absolute right-3 top-3 text-emerald-500" />
                    )}
                  </div>
                </div>

                {isCurrentVerified && !isTotpVerified && (
                  <div className="max-w-md pt-2 animate-in fade-in slide-in-from-top-4 duration-300">
                    <label className="font-semibold text-slate-600 flex items-center gap-1.5">
                      <ShieldCheck size={14} className="text-teal-600"/> Authenticator Code (2FA)
                    </label>
                    <div className="flex items-center gap-2 sm:gap-3 mt-2">
                      {totpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => { inputRefs.current[idx] = el }}
                          type="text"
                          maxLength={1}
                          value={digit}
                          disabled={isTotpVerified}
                          onChange={(e) => handleTotpChange(e.target.value, idx)}
                          onKeyDown={(e) => handleKeyDown(e, idx)}
                          className="size-10 sm:size-12 rounded-xl border-2 border-slate-200 bg-white text-center text-lg font-bold text-slate-900 outline-none transition-all focus:border-teal-600 focus:ring-2 focus:ring-teal-100 shadow-sm disabled:opacity-50 disabled:bg-slate-50 disabled:cursor-not-allowed"
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl pt-2 border-t border-slate-100">
                  <div>
                    <label className="font-semibold text-slate-600 flex items-center justify-between">
                      New Password {!isTotpVerified && <span className="text-[10px] text-slate-400 font-medium">(Locked until verified)</span>}
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      disabled={!isTotpVerified}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 disabled:opacity-50 disabled:bg-slate-50 disabled:cursor-not-allowed transition-all"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-600">Confirm New Password</label>
                    <input
                      type="password"
                      value={confirmPassword}
                      disabled={!isTotpVerified}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 disabled:opacity-50 disabled:bg-slate-50 disabled:cursor-not-allowed transition-all"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isProcessingSecurity}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-6 py-3 text-xs font-semibold text-white shadow-sm hover:bg-slate-900 disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    {isProcessingSecurity ? <Loader2 className="animate-spin" size={16} /> : (
                      !isCurrentVerified ? <KeyRound size={16} /> : (!isTotpVerified ? <ShieldCheck size={16} /> : <Unlock size={16} />)
                    )}
                    <span>
                      {!isCurrentVerified 
                        ? 'Verify Current Password' 
                        : (!isTotpVerified 
                            ? 'Verify Authenticator Code' 
                            : 'Save New Password'
                          )
                      }
                    </span>
                  </button>
                </div>
              </form>
            )}
          </Card>

        </div>
      )}
    </>
  )
}