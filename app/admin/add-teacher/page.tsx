// app/add-teacher/page.tsx
'use client';

import React, { useState, ChangeEvent, useRef } from 'react';

interface Qualification {
  degreeName: string;
  majorSubject: string;
  institute: string;
  passingYear: string;
}

interface BankDetail {
  bankName: string;
  customBankName: string;
  accountTitle: string;
  accountNumber: string;
  iban: string;
  isPrimary: boolean;
}

interface UploadedFiles {
  passportPhoto: File | null;
  cnicFrontBack: File | null;
  degreeScan: File | null;
  resumeCv: File | null;
  policeClearance: File | null;
  nocRelieving: File | null;
}

export default function AddTeacherPage() {
  const [currentStep, setCurrentStep] = useState<number>(1);
  const totalSteps = 5;

  // Step 1: Personal Info
  const [personalInfo, setPersonalInfo] = useState({
    fullName: '',
    guardianName: '',
    guardianRelation: 'Father',
    cnic: '',
    dob: '',
    gender: 'Male',
    bloodGroup: 'O+',
    mobile: '',
    email: '',
    currentAddress: '',
    permanentAddress: '',
    emergencyContact: '',
    emergencyPerson: '',
    emergencyRelation: '',
  });

  // Step 2: Qualifications & Experience
  const [qualifications, setQualifications] = useState<Qualification[]>([
    { degreeName: '', majorSubject: '', institute: '', passingYear: '' },
  ]);
  const [certifications, setCertifications] = useState('');
  const [teachingTenure, setTeachingTenure] = useState('');
  const [previousExperience, setPreviousExperience] = useState('');

  // Step 3: Banking & HR Compensation
  const [bankAccounts, setBankAccounts] = useState<BankDetail[]>([
    {
      bankName: 'Habib Bank Limited (HBL)',
      customBankName: '',
      accountTitle: '',
      accountNumber: '',
      iban: '',
      isPrimary: true,
    },
  ]);
  const [employmentType, setEmploymentType] = useState('Permanent / Full-Time');
  const [expectedSalary, setExpectedSalary] = useState('');
  const [joiningAvailability, setJoiningAvailability] = useState('');

  // Step 4: Documents Upload
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFiles>({
    passportPhoto: null,
    cnicFrontBack: null,
    degreeScan: null,
    resumeCv: null,
    policeClearance: null,
    nocRelieving: null,
  });

  const [previewUrls, setPreviewUrls] = useState<{ [key: string]: string }>({});

  // Input Box References for Auto-focus
  const cnicInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  // ✅ Sahi tareeqa (single element type)
const ibanInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  const standardBanks = [
    'Habib Bank Limited (HBL)',
    'United Bank Limited (UBL)',
    'Meezan Bank Limited',
    'National Bank of Pakistan (NBP)',
    'Bank Alfalah',
    'MCB Bank Limited',
    'Faysal Bank',
    'Allied Bank Limited (ABL)',
    'Askari Bank',
    'Bank Al-Habib',
    'Other',
  ];

  // Helper function to format 13 raw digits into XXXXX-XXXXXXX-X
  const formatRawCnic = (rawDigits: string): string => {
    const cleaned = rawDigits.replace(/\D/g, '').slice(0, 13);
    if (cleaned.length <= 5) return cleaned;
    if (cleaned.length <= 12) return `${cleaned.slice(0, 5)}-${cleaned.slice(5)}`;
    return `${cleaned.slice(0, 5)}-${cleaned.slice(5, 12)}-${cleaned.slice(12, 13)}`;
  };

  // CNIC 13-Box Change Handler
  const handleCnicBoxChange = (index: number, value: string) => {
    const char = value.slice(-1).replace(/\D/g, '');
    const currentRaw = personalInfo.cnic.replace(/\D/g, '');
    const rawArray = currentRaw.padEnd(13, ' ').split('');

    rawArray[index] = char || ' ';
    const newRaw = rawArray.join('').trimEnd();
    setPersonalInfo({ ...personalInfo, cnic: formatRawCnic(newRaw) });

    if (char && index < 12) {
      cnicInputRefs.current[index + 1]?.focus();
    }
  };

  const handleCnicKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    const currentRaw = personalInfo.cnic.replace(/\D/g, '');
    if (e.key === 'Backspace') {
      if (!currentRaw[index] && index > 0) {
        cnicInputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      cnicInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 12) {
      cnicInputRefs.current[index + 1]?.focus();
    }
  };

  const handleCnicPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 13);
    if (pasted) {
      setPersonalInfo({ ...personalInfo, cnic: formatRawCnic(pasted) });
      const nextFocus = Math.min(pasted.length, 12);
      cnicInputRefs.current[nextFocus]?.focus();
    }
  };

const handleIbanBoxChange = (accountIndex: number, charIndex: number, value: string) => {
    const char = value.slice(-1).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const currentIban = (bankAccounts[accountIndex].iban || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
    const ibanArray = currentIban.padEnd(24, ' ').split('');

    ibanArray[charIndex] = char || ' ';
    const newIban = ibanArray.join('').trimEnd();

    handleBankChange(accountIndex, 'iban', newIban);

    if (char && charIndex < 23) {
      ibanInputRefs.current[`${accountIndex}-${charIndex + 1}`]?.focus(); // Added optional chaining ?.
    }
  };
  
 const handleIbanKeyDown = (accountIndex: number, charIndex: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    const currentIban = (bankAccounts[accountIndex].iban || '').replace(/[^A-Z0-9]/gi, '');
    if (e.key === 'Backspace') {
      if (!currentIban[charIndex] && charIndex > 0) {
        const prevInput = ibanInputRefs.current[`${accountIndex}-${charIndex - 1}`];
        if (prevInput) prevInput.focus();
      }
    } else if (e.key === 'ArrowLeft' && charIndex > 0) {
      const prevInput = ibanInputRefs.current[`${accountIndex}-${charIndex - 1}`];
      if (prevInput) prevInput.focus();
    } else if (e.key === 'ArrowRight' && charIndex < 23) {
      const nextInput = ibanInputRefs.current[`${accountIndex}-${charIndex + 1}`];
      if (nextInput) nextInput.focus();
    }
  };

  const handleIbanPaste = (accountIndex: number, e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 24);
    if (pasted) {
      handleBankChange(accountIndex, 'iban', pasted);
      const nextFocus = Math.min(pasted.length, 23);
      ibanInputRefs.current[`${accountIndex}-${nextFocus}`]?.focus();
    }
  };

  // Qualification Handlers
  const handleAddQualification = () => {
    setQualifications([
      ...qualifications,
      { degreeName: '', majorSubject: '', institute: '', passingYear: '' },
    ]);
  };

  const handleRemoveQualification = (index: number) => {
    if (qualifications.length > 1) {
      setQualifications(qualifications.filter((_, i) => i !== index));
    }
  };

  const handleQualificationChange = (index: number, field: keyof Qualification, value: string) => {
    const updated = [...qualifications];
    updated[index][field] = value;
    setQualifications(updated);
  };

  // Bank Detail Handlers
  const handleAddBankAccount = () => {
    setBankAccounts([
      ...bankAccounts,
      {
        bankName: 'Habib Bank Limited (HBL)',
        customBankName: '',
        accountTitle: '',
        accountNumber: '',
        iban: '',
        isPrimary: false,
      },
    ]);
  };

  const handleRemoveBankAccount = (index: number) => {
    if (bankAccounts.length > 1) {
      setBankAccounts(bankAccounts.filter((_, i) => i !== index));
    }
  };

  const handleBankChange = (index: number, field: keyof BankDetail, value: any) => {
    const updated = [...bankAccounts];
    updated[index] = { ...updated[index], [field]: value };
    setBankAccounts(updated);
  };

  // File Upload Handler
  const handleFileChange = (field: keyof UploadedFiles, e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setUploadedFiles((prev) => ({ ...prev, [field]: file }));

      if (file.type.startsWith('image/')) {
        const url = URL.createObjectURL(file);
        setPreviewUrls((prev) => ({ ...prev, [field]: url }));
      } else {
        setPreviewUrls((prev) => ({ ...prev, [field]: '' }));
      }
    }
  };

  const stepsLabel = [
    'Personal Info',
    'Academics & Experience',
    'Bank & Compensation',
    'Document Vault',
    'Review & Submit',
  ];

  const handleFinalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    alert('Teacher Application Submitted Successfully!');
  };

  const progressRatio = (currentStep - 1) / (totalSteps - 1);
  const rawCnicDigits = personalInfo.cnic.replace(/\D/g, '');

  return (
    <>
      {/* Poppins Google Font */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap"
        rel="stylesheet"
      />

      <main
        style={
          {
            fontFamily: "'Poppins', sans-serif",
            '--background': '#f8fafc',
            '--foreground': '#0f172a',
            '--border': '#e2e8f0',
            '--primary': '#0f766e',
          } as React.CSSProperties
        }
        className="min-h-screen bg-[#f8fafc] text-[#0f172a] py-8 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold tracking-tight text-[#0f766e]">
              Teacher Application & Onboarding
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Please enter your complete verified details and attach required official documents.
            </p>
          </div>

          {/* Stepper / Progress Bar Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-[#e2e8f0] p-6 mb-8">
            <div className="relative mb-2">
              {/* Background Track */}
              <div
                className="absolute top-[18px] left-[18px] right-[18px] h-[3px] bg-slate-200 -translate-y-1/2 rounded pointer-events-none"
              />

              {/* Active Animated Progress Line */}
              <div
                className="absolute top-[18px] left-[18px] h-[3px] bg-[#0f766e] -translate-y-1/2 transition-all duration-500 ease-in-out rounded pointer-events-none"
                style={{
                  width: `calc(${progressRatio} * (100% - 36px))`,
                }}
              />

              {/* Step Circles */}
              <div className="relative flex justify-between items-start">
                {stepsLabel.map((label, index) => {
                  const stepNumber = index + 1;
                  const isDone = stepNumber < currentStep;
                  const isActive = stepNumber === currentStep;

                  return (
                    <div key={label} className="flex flex-col items-center z-10">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300 ${
                          isDone
                            ? 'bg-[#0f766e] text-white shadow-md'
                            : isActive
                            ? 'bg-white border-2 border-[#0f766e] text-[#0f766e] shadow-md ring-4 ring-[#0f766e]/15'
                            : 'bg-white text-slate-400 border-2 border-slate-200'
                        }`}
                      >
                        {isDone ? '✓' : stepNumber}
                      </div>
                      <span
                        className={`text-xs mt-2.5 font-medium hidden md:block text-center max-w-[105px] leading-tight ${
                          isActive
                            ? 'text-[#0f766e] font-semibold'
                            : isDone
                            ? 'text-slate-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="text-center font-medium text-xs text-[#0f766e] md:hidden mt-3">
              Step {currentStep} of {totalSteps}: {stepsLabel[currentStep - 1]}
            </div>
          </div>

          {/* Form Step Content Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-[#e2e8f0] p-6 sm:p-8">
            {/* STEP 1: PERSONAL INFORMATION */}
            {currentStep === 1 && (
              <div>
                <h2 className="text-xl font-bold text-[#0f766e] border-b pb-3 mb-6">
                  Basic Personal Information
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Full Legal Name (As per National ID / Passport) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Muhammad Rizwan Khan"
                      value={personalInfo.fullName}
                      onChange={(e) => setPersonalInfo({ ...personalInfo, fullName: e.target.value })}
                      className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Guardian Type
                    </label>
                    <select
                      value={personalInfo.guardianRelation}
                      onChange={(e) =>
                        setPersonalInfo({ ...personalInfo, guardianRelation: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-sm outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e] bg-white"
                    >
                      <option value="Father">Father</option>
                      <option value="Husband">Husband</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Father / Husband's Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Tariq Mahmood Khan"
                      value={personalInfo.guardianName}
                      onChange={(e) =>
                        setPersonalInfo({ ...personalInfo, guardianName: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                    />
                  </div>

                  {/* 13-Digit Interactive CNIC Input Boxes */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      National ID / CNIC Number (13 Digits) *
                    </label>
                    <p className="text-xs text-slate-400 mb-2">
                      Type digits or paste complete CNIC. Automatic jump and formatting are enabled.
                    </p>

                    <div
                      onPaste={handleCnicPaste}
                      className="flex flex-wrap items-center gap-1.5 sm:gap-2 bg-slate-50 p-3 sm:p-4 rounded-xl border border-slate-200"
                    >
                      {/* First Part: 5 Digits */}
                      <div className="flex items-center gap-1 sm:gap-1.5">
                        {[0, 1, 2, 3, 4].map((idx) => (
                          <input
                            key={idx}
                            ref={(el) => {
                              cnicInputRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={rawCnicDigits[idx] || ''}
                            onChange={(e) => handleCnicBoxChange(idx, e.target.value)}
                            onKeyDown={(e) => handleCnicKeyDown(idx, e)}
                            className="w-7 h-9 sm:w-9 sm:h-11 text-center font-mono font-bold text-sm sm:text-base bg-white border border-[#e2e8f0] rounded-lg shadow-sm outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20 transition-all"
                          />
                        ))}
                      </div>

                      {/* First Dash */}
                      <span className="text-lg sm:text-xl font-bold text-slate-400 select-none">-</span>

                      {/* Middle Part: 7 Digits */}
                      <div className="flex items-center gap-1 sm:gap-1.5">
                        {[5, 6, 7, 8, 9, 10, 11].map((idx) => (
                          <input
                            key={idx}
                            ref={(el) => {
                              cnicInputRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={rawCnicDigits[idx] || ''}
                            onChange={(e) => handleCnicBoxChange(idx, e.target.value)}
                            onKeyDown={(e) => handleCnicKeyDown(idx, e)}
                            className="w-7 h-9 sm:w-9 sm:h-11 text-center font-mono font-bold text-sm sm:text-base bg-white border border-[#e2e8f0] rounded-lg shadow-sm outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20 transition-all"
                          />
                        ))}
                      </div>

                      {/* Second Dash */}
                      <span className="text-lg sm:text-xl font-bold text-slate-400 select-none">-</span>

                      {/* Last Digit: 1 Digit */}
                      <div>
                        <input
                          ref={(el) => {
                            cnicInputRefs.current[12] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={rawCnicDigits[12] || ''}
                          onChange={(e) => handleCnicBoxChange(12, e.target.value)}
                          onKeyDown={(e) => handleCnicKeyDown(12, e)}
                          className="w-7 h-9 sm:w-9 sm:h-11 text-center font-mono font-bold text-sm sm:text-base bg-white border border-[#e2e8f0] rounded-lg shadow-sm outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20 transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Date of Birth
                      </label>
                      <input
                        type="date"
                        value={personalInfo.dob}
                        onChange={(e) => setPersonalInfo({ ...personalInfo, dob: e.target.value })}
                        className="w-full rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Blood Group
                      </label>
                      <select
                        value={personalInfo.bloodGroup}
                        onChange={(e) =>
                          setPersonalInfo({ ...personalInfo, bloodGroup: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-sm outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e] bg-white"
                      >
                        <option value="A+">A+</option>
                        <option value="A-">A-</option>
                        <option value="B+">B+</option>
                        <option value="B-">B-</option>
                        <option value="O+">O+</option>
                        <option value="O-">O-</option>
                        <option value="AB+">AB+</option>
                        <option value="AB-">AB-</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Gender
                    </label>
                    <select
                      value={personalInfo.gender}
                      onChange={(e) => setPersonalInfo({ ...personalInfo, gender: e.target.value })}
                      className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e] bg-white"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Primary Mobile Contact *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+92 300 9876543"
                      value={personalInfo.mobile}
                      onChange={(e) => setPersonalInfo({ ...personalInfo, mobile: e.target.value })}
                      className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Active Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="m.rizwan@theschool.edu.pk"
                      value={personalInfo.email}
                      onChange={(e) => setPersonalInfo({ ...personalInfo, email: e.target.value })}
                      className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f766e] focus:ring-1 focus:ring-[#0f766e]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Current Residential Address *
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Flat 4-B, Block 6, Gulshan-e-Iqbal, Karachi"
                      value={personalInfo.currentAddress}
                      onChange={(e) =>
                        setPersonalInfo({ ...personalInfo, currentAddress: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none focus:border-[#0f766e]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Permanent Address (As on ID)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. House 12, Street 4, Sector G-9/1, Islamabad"
                      value={personalInfo.permanentAddress}
                      onChange={(e) =>
                        setPersonalInfo({ ...personalInfo, permanentAddress: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none focus:border-[#0f766e]"
                    />
                  </div>
                </div>

                {/* Emergency Contact Section */}
                <div className="mt-8 pt-6 border-t border-[#e2e8f0]">
                  <h3 className="text-sm font-bold text-red-600 uppercase tracking-wider flex items-center gap-2 mb-4">
                    <span>🚨</span> Emergency Contact Details
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Contact Person Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Shahid Khan"
                        value={personalInfo.emergencyPerson}
                        onChange={(e) =>
                          setPersonalInfo({ ...personalInfo, emergencyPerson: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none focus:border-[#0f766e]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Relationship
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Brother / Spouse"
                        value={personalInfo.emergencyRelation}
                        onChange={(e) =>
                          setPersonalInfo({ ...personalInfo, emergencyRelation: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none focus:border-[#0f766e]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Emergency Phone Number
                      </label>
                      <input
                        type="tel"
                        placeholder="+92 321 4455667"
                        value={personalInfo.emergencyContact}
                        onChange={(e) =>
                          setPersonalInfo({ ...personalInfo, emergencyContact: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none focus:border-[#0f766e]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: ACADEMICS & QUALIFICATIONS */}
            {currentStep === 2 && (
              <div>
                <div className="flex justify-between items-center border-b pb-3 mb-6">
                  <h2 className="text-xl font-bold text-[#0f766e]">
                    Academic & Professional Qualifications
                  </h2>
                  <button
                    type="button"
                    onClick={handleAddQualification}
                    className="text-xs bg-[#0f766e] text-white px-3 py-1.5 rounded-lg hover:bg-[#0f766e]/90 font-medium transition"
                  >
                    + Add Another Degree
                  </button>
                </div>

                {qualifications.map((qual, index) => (
                  <div
                    key={index}
                    className="p-4 mb-4 rounded-xl border border-slate-200 bg-slate-50/50 relative"
                  >
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Qualification #{index + 1}
                      </span>
                      {qualifications.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveQualification(index)}
                          className="text-xs text-red-500 hover:text-red-700 font-medium"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Degree / Qualification Title *
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. M.Phil in Mathematics"
                          value={qual.degreeName}
                          onChange={(e) =>
                            handleQualificationChange(index, 'degreeName', e.target.value)
                          }
                          className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none bg-white focus:border-[#0f766e]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Major Subject / Specialization
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Pure & Applied Mathematics"
                          value={qual.majorSubject}
                          onChange={(e) =>
                            handleQualificationChange(index, 'majorSubject', e.target.value)
                          }
                          className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none bg-white focus:border-[#0f766e]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Graduating University / Board
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. University of Karachi"
                          value={qual.institute}
                          onChange={(e) =>
                            handleQualificationChange(index, 'institute', e.target.value)
                          }
                          className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none bg-white focus:border-[#0f766e]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Year of Passing
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 2019"
                          value={qual.passingYear}
                          onChange={(e) =>
                            handleQualificationChange(index, 'passingYear', e.target.value)
                          }
                          className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none bg-white focus:border-[#0f766e]"
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <div className="mt-6 pt-4 border-t border-[#e2e8f0] space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Professional Certifications & Diplomas
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. B.Ed (Professional Teaching Practice), Cambridge Pedagogy Training Course"
                      value={certifications}
                      onChange={(e) => setCertifications(e.target.value)}
                      className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none focus:border-[#0f766e]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Total Teaching Tenure
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 7.5 Years"
                        value={teachingTenure}
                        onChange={(e) => setTeachingTenure(e.target.value)}
                        className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none focus:border-[#0f766e]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Previous Work Experience (Institutes & Roles)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Army Public School (APS) - Senior Mathematics Faculty (4 Years)"
                        value={previousExperience}
                        onChange={(e) => setPreviousExperience(e.target.value)}
                        className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none focus:border-[#0f766e]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: BANKING DETAILS & COMPENSATION */}
            {currentStep === 3 && (
              <div>
                <div className="flex justify-between items-center border-b pb-3 mb-6">
                  <div>
                    <h2 className="text-xl font-bold text-[#0f766e]">
                      Banking & Expected Compensation
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      You can add multiple verified bank accounts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddBankAccount}
                    className="text-xs bg-[#0f766e] text-white px-3 py-1.5 rounded-lg hover:bg-[#0f766e]/90 font-medium transition"
                  >
                    + Add Another Bank
                  </button>
                </div>

                {bankAccounts.map((account, index) => {
                  const rawIban = (account.iban || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();

                  return (
                    <div
                      key={index}
                      className="p-5 mb-5 rounded-xl border border-slate-200 bg-slate-50/50 relative"
                    >
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-xs font-bold text-[#0f766e] uppercase tracking-wider">
                          Bank Account #{index + 1}
                        </span>
                        {bankAccounts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveBankAccount(index)}
                            className="text-xs text-red-500 hover:text-red-700 font-medium"
                          >
                            Remove Account
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Select Bank *
                          </label>
                          <select
                            value={account.bankName}
                            onChange={(e) => handleBankChange(index, 'bankName', e.target.value)}
                            className="w-full rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none bg-white focus:border-[#0f766e]"
                          >
                            {standardBanks.map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        </div>

                        {account.bankName === 'Other' && (
                          <div>
                            <label className="block text-xs font-medium text-slate-600 mb-1">
                              Specify Other Bank Name *
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="Enter bank name"
                              value={account.customBankName}
                              onChange={(e) =>
                                handleBankChange(index, 'customBankName', e.target.value)
                              }
                              className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none bg-white focus:border-[#0f766e]"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Account Title (Must Match National ID) *
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Muhammad Rizwan Khan"
                            value={account.accountTitle}
                            onChange={(e) =>
                              handleBankChange(index, 'accountTitle', e.target.value)
                            }
                            className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none bg-white focus:border-[#0f766e]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Account Number
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 00123456789012"
                            value={account.accountNumber}
                            onChange={(e) =>
                              handleBankChange(index, 'accountNumber', e.target.value)
                            }
                            className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none bg-white focus:border-[#0f766e]"
                          />
                        </div>

                        {/* 24-Character Interactive IBAN Input Boxes */}
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            IBAN Number (24 Alphanumeric Characters) *
                          </label>
                          <p className="text-xs text-slate-400 mb-2">
                            Formatted in groups of 4. Characters are auto-capitalized with auto-advance and paste support.
                          </p>

                          <div
                            onPaste={(e) => handleIbanPaste(index, e)}
                            className="bg-white p-3.5 rounded-xl border border-slate-200 overflow-x-auto"
                          >
                            <div className="flex items-center gap-2 sm:gap-3 min-w-max">
                              {[0, 1, 2, 3, 4, 5].map((groupIndex) => (
                                <div key={groupIndex} className="flex items-center gap-1 sm:gap-1.5">
                                  {[0, 1, 2, 3].map((subIndex) => {
                                    const charIndex = groupIndex * 4 + subIndex;
                                    return (
                                      <input
                                        key={charIndex}
                                        ref={(el) => {
                                          ibanInputRefs.current[`${index}-${charIndex}`] = el;
                                        }}
                                        type="text"
                                        maxLength={1}
                                        value={rawIban[charIndex] || ''}
                                        onChange={(e) =>
                                          handleIbanBoxChange(index, charIndex, e.target.value)
                                        }
                                        onKeyDown={(e) => handleIbanKeyDown(index, charIndex, e)}
                                        className="w-6 h-8 sm:w-8 sm:h-10 text-center uppercase font-mono font-bold text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-md outline-none focus:border-[#0f766e] focus:bg-white focus:ring-2 focus:ring-[#0f766e]/20 transition-all"
                                      />
                                    );
                                  })}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div className="mt-6 pt-5 border-t border-[#e2e8f0] grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Employment Preference
                    </label>
                    <select
                      value={employmentType}
                      onChange={(e) => setEmploymentType(e.target.value)}
                      className="w-full rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none bg-white focus:border-[#0f766e]"
                    >
                      <option value="Permanent / Full-Time">Permanent / Full-Time</option>
                      <option value="Part-Time / Visiting">Part-Time / Visiting</option>
                      <option value="Contract Basis">Contract Basis</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Expected Monthly Salary (PKR)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Rs. 55,000"
                      value={expectedSalary}
                      onChange={(e) => setExpectedSalary(e.target.value)}
                      className="w-full rounded-lg border border-[#e2e8f0] px-3.5 py-2 text-sm outline-none focus:border-[#0f766e]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Available Joining Date
                    </label>
                    <input
                      type="date"
                      value={joiningAvailability}
                      onChange={(e) => setJoiningAvailability(e.target.value)}
                      className="w-full rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm outline-none focus:border-[#0f766e]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: DOCUMENT VAULT & UPLOADS */}
            {currentStep === 4 && (
              <div>
                <h2 className="text-xl font-bold text-[#0f766e] border-b pb-3 mb-2">
                  Document Vault & Attachments
                </h2>
                <p className="text-xs text-slate-500 mb-6">
                  Please upload clear legible scans or high-resolution images (JPG, PNG, or PDF formats).
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Passport Photo */}
                  <div className="p-4 border rounded-xl bg-slate-50 border-slate-200">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      1. Passport Size Photo *
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileChange('passportPhoto', e)}
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0f766e] file:text-white hover:file:bg-[#0f766e]/90 cursor-pointer"
                    />
                    {previewUrls.passportPhoto && (
                      <div className="mt-3 flex items-center gap-3">
                        <img
                          src={previewUrls.passportPhoto}
                          alt="Passport Preview"
                          className="w-16 h-16 object-cover rounded-lg border border-[#e2e8f0]"
                        />
                        <span className="text-xs text-emerald-600 font-medium">✓ Uploaded</span>
                      </div>
                    )}
                  </div>

                  {/* CNIC Copy */}
                  <div className="p-4 border rounded-xl bg-slate-50 border-slate-200">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      2. National ID / CNIC (Front & Back) *
                    </label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => handleFileChange('cnicFrontBack', e)}
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0f766e] file:text-white hover:file:bg-[#0f766e]/90 cursor-pointer"
                    />
                    {uploadedFiles.cnicFrontBack && (
                      <p className="text-xs text-emerald-600 mt-2 font-medium">
                        ✓ {uploadedFiles.cnicFrontBack.name}
                      </p>
                    )}
                  </div>

                  {/* Degree & Transcripts */}
                  <div className="p-4 border rounded-xl bg-slate-50 border-slate-200">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      3. Degree & Transcripts (Attested Copies) *
                    </label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => handleFileChange('degreeScan', e)}
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0f766e] file:text-white hover:file:bg-[#0f766e]/90 cursor-pointer"
                    />
                    {uploadedFiles.degreeScan && (
                      <p className="text-xs text-emerald-600 mt-2 font-medium">
                        ✓ {uploadedFiles.degreeScan.name}
                      </p>
                    )}
                  </div>

                  {/* Resume / CV */}
                  <div className="p-4 border rounded-xl bg-slate-50 border-slate-200">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      4. Updated Professional CV / Resume *
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => handleFileChange('resumeCv', e)}
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0f766e] file:text-white hover:file:bg-[#0f766e]/90 cursor-pointer"
                    />
                    {uploadedFiles.resumeCv && (
                      <p className="text-xs text-emerald-600 mt-2 font-medium">
                        ✓ {uploadedFiles.resumeCv.name}
                      </p>
                    )}
                  </div>

                  {/* Police Clearance */}
                  <div className="p-4 border rounded-xl bg-slate-50 border-slate-200">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      5. Police Clearance / Character Certificate
                    </label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => handleFileChange('policeClearance', e)}
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0f766e] file:text-white hover:file:bg-[#0f766e]/90 cursor-pointer"
                    />
                    {uploadedFiles.policeClearance && (
                      <p className="text-xs text-emerald-600 mt-2 font-medium">
                        ✓ {uploadedFiles.policeClearance.name}
                      </p>
                    )}
                  </div>

                  {/* Relieving / NOC */}
                  <div className="p-4 border rounded-xl bg-slate-50 border-slate-200">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      6. Prior Institute Relieving Letter / NOC
                    </label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => handleFileChange('nocRelieving', e)}
                      className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0f766e] file:text-white hover:file:bg-[#0f766e]/90 cursor-pointer"
                    />
                    {uploadedFiles.nocRelieving && (
                      <p className="text-xs text-emerald-600 mt-2 font-medium">
                        ✓ {uploadedFiles.nocRelieving.name}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5: FINAL APPLICATION REVIEW */}
            {currentStep === 5 && (
              <div>
                <div className="border-b pb-3 mb-6 flex justify-between items-center">
                  <h2 className="text-xl font-bold text-[#0f766e]">
                    Application Review & Verification
                  </h2>
                  <span className="text-xs bg-emerald-100 text-emerald-800 font-semibold px-2.5 py-1 rounded-full">
                    Ready For Submission
                  </span>
                </div>

                {/* Profile Snapshot Header */}
                <div className="p-5 bg-slate-50 rounded-xl border border-slate-200 mb-6 flex flex-col sm:flex-row items-center sm:items-start gap-4">
                  {previewUrls.passportPhoto ? (
                    <img
                      src={previewUrls.passportPhoto}
                      alt="Uploaded Profile"
                      className="w-24 h-24 rounded-xl object-cover border-2 border-[#0f766e] shadow-sm"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-xl bg-slate-200 flex items-center justify-center text-slate-400 text-xs text-center p-2">
                      No Photo Uploaded
                    </div>
                  )}

                  <div className="flex-1 text-center sm:text-left">
                    <h3 className="text-lg font-bold text-slate-900">
                      {personalInfo.fullName || 'Muhammad Rizwan Khan'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {personalInfo.guardianRelation}: {personalInfo.guardianName || 'Tariq Mahmood Khan'}
                    </p>
                    <div className="mt-2 flex flex-wrap justify-center sm:justify-start gap-2 text-xs">
                      <span className="bg-white border px-2 py-0.5 rounded font-mono text-slate-700">
                        CNIC: {personalInfo.cnic || '42101-3849102-1'}
                      </span>
                      <span className="bg-white border px-2 py-0.5 rounded text-slate-700">
                        {personalInfo.gender} • Blood Group: {personalInfo.bloodGroup}
                      </span>
                      <span className="bg-white border px-2 py-0.5 rounded text-slate-700">
                        Mobile: {personalInfo.mobile || '+92 300 9876543'}
                      </span>
                      <span className="bg-white border px-2 py-0.5 rounded text-[#0f766e] font-medium">
                        Email: {personalInfo.email || 'm.rizwan@theschool.edu.pk'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Data Review Grids */}
                <div className="space-y-6 text-xs sm:text-sm">
                  {/* Addresses & Emergency */}
                  <div className="border rounded-xl p-4">
                    <h4 className="font-bold text-[#0f766e] uppercase tracking-wider text-xs mb-3">
                      Addresses & Emergency Contacts
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                      <div>
                        <span className="font-medium text-slate-400 block text-xs">Current Address:</span>
                        {personalInfo.currentAddress || 'Flat 4-B, Block 6, Gulshan-e-Iqbal, Karachi'}
                      </div>
                      <div>
                        <span className="font-medium text-slate-400 block text-xs">Permanent Address:</span>
                        {personalInfo.permanentAddress || 'House 12, Street 4, Sector G-9/1, Islamabad'}
                      </div>
                      <div className="sm:col-span-2 pt-2 border-t">
                        <span className="font-medium text-slate-400 block text-xs">Emergency Contact:</span>
                        {personalInfo.emergencyPerson || 'Shahid Khan'} (
                        {personalInfo.emergencyRelation || 'Brother'}) —{' '}
                        {personalInfo.emergencyContact || '+92 321 4455667'}
                      </div>
                    </div>
                  </div>

                  {/* Academic Credentials */}
                  <div className="border rounded-xl p-4">
                    <h4 className="font-bold text-[#0f766e] uppercase tracking-wider text-xs mb-3">
                      Academic Credentials
                    </h4>
                    <div className="space-y-2">
                      {qualifications.map((q, i) => (
                        <div key={i} className="flex justify-between items-center py-1 border-b last:border-b-0">
                          <div>
                            <span className="font-semibold text-slate-800">
                              {q.degreeName || 'M.Phil in Mathematics'}
                            </span>{' '}
                            - <span className="text-slate-600">{q.majorSubject || 'Pure & Applied Mathematics'}</span>
                            <div className="text-xs text-slate-400">
                              {q.institute || 'University of Karachi'} ({q.passingYear || '2019'})
                            </div>
                          </div>
                          <span className="text-xs bg-emerald-50 text-emerald-700 font-medium px-2 py-0.5 rounded">
                            Verified Entry
                          </span>
                        </div>
                      ))}
                    </div>

                    {(certifications || teachingTenure) && (
                      <div className="mt-3 pt-3 border-t text-xs text-slate-600 space-y-1">
                        <div>
                          <strong>Certifications:</strong> {certifications || 'B.Ed, Cambridge Pedagogy Training Course'}
                        </div>
                        <div>
                          <strong>Teaching Tenure:</strong> {teachingTenure || '7.5 Years'} |{' '}
                          <strong>Prior Experience:</strong> {previousExperience || 'APS Senior Mathematics Faculty (4 Years)'}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bank Accounts Summary */}
                  <div className="border rounded-xl p-4">
                    <h4 className="font-bold text-[#0f766e] uppercase tracking-wider text-xs mb-3">
                      Bank Accounts Details
                    </h4>
                    <div className="space-y-3">
                      {bankAccounts.map((b, i) => (
                        <div
                          key={i}
                          className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-semibold text-slate-800">
                              {b.bankName === 'Other' ? b.customBankName || 'Other Bank' : b.bankName}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              Title: {b.accountTitle || personalInfo.fullName || 'Muhammad Rizwan Khan'} | A/C:{' '}
                              {b.accountNumber || '00123456789012'}
                            </div>
                            <div className="text-xs text-[#0f766e] font-mono">
                              IBAN: {b.iban || 'PK36HABB0000123456789012'}
                            </div>
                          </div>
                          <span className="text-xs font-semibold px-2 py-1 bg-white border rounded text-slate-600 self-start sm:self-center">
                            {b.isPrimary ? 'Primary Account' : `Account #${i + 1}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Uploaded Documents Status */}
                  <div className="border rounded-xl p-4">
                    <h4 className="font-bold text-[#0f766e] uppercase tracking-wider text-xs mb-3">
                      Uploaded Documents Status
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      <div className="p-2 border rounded bg-slate-50">
                        <span className="text-slate-400 block">Photo:</span>
                        <span className="font-medium text-emerald-600">
                          {uploadedFiles.passportPhoto ? '✓ Uploaded' : 'Not Uploaded'}
                        </span>
                      </div>
                      <div className="p-2 border rounded bg-slate-50">
                        <span className="text-slate-400 block">CNIC / ID Scan:</span>
                        <span className="font-medium text-emerald-600">
                          {uploadedFiles.cnicFrontBack ? '✓ Uploaded' : 'Not Uploaded'}
                        </span>
                      </div>
                      <div className="p-2 border rounded bg-slate-50">
                        <span className="text-slate-400 block">Attested Degrees:</span>
                        <span className="font-medium text-emerald-600">
                          {uploadedFiles.degreeScan ? '✓ Uploaded' : 'Not Uploaded'}
                        </span>
                      </div>
                      <div className="p-2 border rounded bg-slate-50">
                        <span className="text-slate-400 block">Resume / CV:</span>
                        <span className="font-medium text-emerald-600">
                          {uploadedFiles.resumeCv ? '✓ Uploaded' : 'Not Uploaded'}
                        </span>
                      </div>
                      <div className="p-2 border rounded bg-slate-50">
                        <span className="text-slate-400 block">Police Clearance:</span>
                        <span className="font-medium text-emerald-600">
                          {uploadedFiles.policeClearance ? '✓ Uploaded' : 'Optional / Blank'}
                        </span>
                      </div>
                      <div className="p-2 border rounded bg-slate-50">
                        <span className="text-slate-400 block">Relieving / NOC:</span>
                        <span className="font-medium text-emerald-600">
                          {uploadedFiles.nocRelieving ? '✓ Uploaded' : 'Optional / Blank'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Stepper Navigation Buttons */}
            <div className="mt-8 pt-5 border-t border-[#e2e8f0] flex justify-between items-center">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep((prev) => Math.max(prev - 1, 1))}
                  className="px-5 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition"
                >
                  ← Back
                </button>
              ) : (
                <div />
              )}

              {currentStep < totalSteps ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep((prev) => Math.min(prev + 1, totalSteps))}
                  className="px-6 py-2.5 rounded-lg bg-[#0f766e] text-white text-sm font-semibold hover:bg-[#0f766e]/90 shadow-sm transition"
                >
                  Next Step →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinalSubmit}
                  className="px-8 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 shadow-md transition"
                >
                  Confirm & Submit Application ✓
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}