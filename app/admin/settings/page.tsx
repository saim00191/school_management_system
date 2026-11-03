"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { 
  Building2, 
  CalendarDays, 
  CreditCard, 
  BellRing, 
  ShieldCheck, 
  History, 
  Save, 
  Loader2, 
  CheckCircle2,
  AlertCircle,
  LogOut,
  Plus,
  Trash2
} from "lucide-react";



interface AuditLogItem {
  username: string;
  location: string;
  device_info: string;
  ip_address: string;
  status: "Success" | "Failed";
  created_at: string;
}

export default function AdminSettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [settingsId, setSettingsId] = useState<string | null>(null);

  const [institute, setInstitute] = useState({
    school_name: "",
    tagline: "",
    email: "",
    phone: "",
    address: "",
  });

  const [academic, setAcademic] = useState({
    active_session: "",
    grading_system: "Percentage (0-100%)",
    passing_marks: 0,
    attendance_threshold: 0,
    default_period_duration_mins: 0,
  });

  const [finance, setFinance] = useState({
    late_fee_amount: 0,
    registered_accounts: [
      { id: Date.now(), bank_name: "", account_number: "" }
    ],
  });

  const [automation, setAutomation] = useState({
    auto_sms_absent: false,
    auto_email_fee_due: false,
    daily_admin_report: false,
  });

  const [security, setSecurity] = useState({
    two_factor_auth_enabled: false,
    session_timeout_minutes: 0,
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  useEffect(() => {
    fetchSettings();
    fetchLoginHistory();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase.from("school_settings").select("*").maybeSingle();
      if (data) {
        setSettingsId(data.id);
        if (data.institute_profile) setInstitute(prev => ({ ...prev, ...data.institute_profile }));
        if (data.academic_setup) setAcademic(prev => ({ ...prev, ...data.academic_setup }));
        if (data.automation_toggles) setAutomation(prev => ({ ...prev, ...data.automation_toggles }));
        if (data.security_settings) setSecurity(prev => ({ ...prev, ...data.security_settings }));
        if (data.financial_rules) {
           setFinance(prev => ({
             ...prev,
             ...data.financial_rules,
             registered_accounts: data.financial_rules.registered_accounts?.length > 0 
                ? data.financial_rules.registered_accounts 
                : prev.registered_accounts
           }));
        }
      }
    } catch (err) {
      console.error("Error fetching settings:", err);
    }
  };

  const fetchLoginHistory = async () => {
    try {
      // 🛠️ Fetching from dedicated login_history table
      const { data, error } = await supabase
        .from("login_history")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10);

      if (data) {
        setAuditLogs(data);
      }
    } catch (err) {
      console.error("Error fetching login history:", err);
    } finally {
      setFetching(false);
    }
  };

  const handleAddAccount = () => {
    setFinance((prev) => ({
      ...prev,
      registered_accounts: [
        ...prev.registered_accounts,
        { id: Date.now(), bank_name: "", account_number: "" }
      ]
    }));
  };

  const handleRemoveAccount = (id: number) => {
    setFinance((prev) => ({
      ...prev,
      registered_accounts: prev.registered_accounts.filter(acc => acc.id !== id)
    }));
  };

  const handleAccountChange = (id: number, field: string, value: string) => {
    setFinance((prev) => ({
      ...prev,
      registered_accounts: prev.registered_accounts.map(acc => 
        acc.id === id ? { ...acc, [field]: value } : acc
      )
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const payload = {
        institute_profile: institute,
        academic_setup: academic,
        financial_rules: finance,
        automation_toggles: automation,
        security_settings: security
      };

      let error;
      if (settingsId) {
        const res = await supabase.from("school_settings").update(payload).eq("id", settingsId);
        error = res.error;
      } else {
        const res = await supabase.from("school_settings").insert([payload]);
        error = res.error;
      }

      if (error) throw error;

      setMessage({ type: "success", text: "Settings successfully updated and saved!" });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => setMessage(null), 4000);
      if (!settingsId) fetchSettings(); 

    } catch (err: unknown) {
      setMessage({ type: "error", text: "Failed to save settings: " + (err as Error).message });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/admin-logout", { method: "POST" });
    router.push("/admin/login");
  };

  if (fetching) {
    return (
      <div className="h-[calc(100vh-80px)] flex items-center justify-center bg-slate-50 w-full">
        <div className="flex items-center gap-3 bg-white px-6 py-4 rounded-2xl shadow-sm border border-slate-200">
          <Loader2 className="w-5 h-5 animate-spin text-teal-700" />
          <span className="font-bold text-slate-700 text-sm">Loading System Settings...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[calc(100vh-80px)] bg-slate-50 flex flex-col w-full">
      
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 md:px-6 lg:px-8 py-6 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 bg-teal-800 rounded-xl flex items-center justify-center shadow-inner text-2xl">⚙️</div>
             <div>
               <h1 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight leading-tight">System Settings</h1>
               <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Manage School Configurations</p>
             </div>
          </div>
          <button onClick={handleLogout} className="flex items-center justify-center gap-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 font-bold text-xs px-5 py-2.5 rounded-xl transition w-full sm:w-auto">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>

      <div className="flex-1 w-full px-4 md:px-6 lg:px-8 py-6 md:py-8">
        
        {message && (
          <div className={`mb-6 p-4 rounded-2xl text-sm font-bold flex items-center gap-3 shadow-sm ${
            message.type === "success" ? "bg-emerald-50 border border-emerald-200 text-emerald-800" : "bg-rose-50 border border-rose-200 text-rose-800"
          }`}>
            {message.type === "success" ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />}
            <span>{message.text}</span>
          </div>
        )}

        <form id="settings-form" onSubmit={handleSave} className="space-y-6 md:space-y-8 w-full">
          {/* INSTITUTE PROFILE */}
          <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200 w-full">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-6">
              <div className="w-10 h-10 bg-teal-50 rounded-xl flex items-center justify-center">
                <Building2 className="w-5 h-5 text-teal-700" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-800">Institute Profile</h2>
                <p className="text-xs text-slate-500 font-medium">Official branding, contact info, and current year.</p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-5 md:gap-6">
              <div className="lg:col-span-2 2xl:col-span-1">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">School Name</label>
                <input type="text" required value={institute.school_name} onChange={(e) => setInstitute({...institute, school_name: e.target.value})} className="w-full h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-teal-600 outline-none font-semibold text-slate-800 text-sm transition" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Tagline / Slogan</label>
                <input type="text" value={institute.tagline} onChange={(e) => setInstitute({...institute, tagline: e.target.value})} className="w-full h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-teal-600 outline-none font-semibold text-slate-800 text-sm transition" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Official Email</label>
                <input type="email" value={institute.email} onChange={(e) => setInstitute({...institute, email: e.target.value})} className="w-full h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-teal-600 outline-none font-semibold text-slate-800 text-sm transition" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Phone Number</label>
                <input type="text" value={institute.phone} onChange={(e) => setInstitute({...institute, phone: e.target.value})} className="w-full h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-teal-600 outline-none font-semibold text-slate-800 text-sm transition" />
              </div>
              <div className="md:col-span-2 lg:col-span-2 2xl:col-span-2">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Campus Address</label>
                <input type="text" value={institute.address} onChange={(e) => setInstitute({...institute, address: e.target.value})} className="w-full h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-teal-600 outline-none font-semibold text-slate-800 text-sm transition" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Active Session</label>
                <input type="text" value={academic.active_session} onChange={(e) => setAcademic({...academic, active_session: e.target.value})} className="w-full h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-teal-600 outline-none font-semibold text-slate-800 text-sm transition" />
              </div>
            </div>
          </div>

          {/* ACADEMIC & BANK ACCOUNTS */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 md:gap-8 w-full items-start">
            <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200 h-full">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-6">
                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center">
                  <CalendarDays className="w-5 h-5 text-indigo-700" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-800">Academic Setup</h2>
                  <p className="text-xs text-slate-500 font-medium">Grading criteria and attendance marks.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Grading System</label>
                  <select value={academic.grading_system} onChange={(e) => setAcademic({...academic, grading_system: e.target.value})} className="w-full h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-indigo-600 outline-none font-semibold text-slate-800 text-sm transition cursor-pointer">
                    <option>Percentage (0-100%)</option>
                    <option>GPA Scale (4.0)</option>
                    <option>Letter Grade (A-F)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Passing Marks (%)</label>
                  <input type="number" required value={academic.passing_marks || ""} onChange={(e) => setAcademic({...academic, passing_marks: Number(e.target.value)})} className="w-full h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-indigo-600 outline-none font-semibold text-slate-800 text-sm transition" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Minimum Attendance (%)</label>
                  <input type="number" required value={academic.attendance_threshold || ""} onChange={(e) => setAcademic({...academic, attendance_threshold: Number(e.target.value)})} className="w-full h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-indigo-600 outline-none font-semibold text-slate-800 text-sm transition" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Period Duration (Mins)</label>
                  <input type="number" required value={academic.default_period_duration_mins || ""} onChange={(e) => setAcademic({...academic, default_period_duration_mins: Number(e.target.value)})} className="w-full h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-indigo-600 outline-none font-semibold text-slate-800 text-sm transition" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200 h-full flex flex-col">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-6 shrink-0">
                <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
                  <CreditCard className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-800">Bank Accounts & Fees</h2>
                  <p className="text-xs text-slate-500 font-medium">Manage registered fee collection accounts.</p>
                </div>
              </div>
              
              <div className="flex-1 space-y-6">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Late Fee Fine (Rs.)</label>
                  <input type="number" required value={finance.late_fee_amount || ""} onChange={(e) => setFinance({...finance, late_fee_amount: Number(e.target.value)})} className="w-full md:w-1/2 h-12 px-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-emerald-600 outline-none font-semibold text-slate-800 text-sm transition" />
                </div>

                <div className="pt-2">
                  <div className="flex items-center justify-between mb-4">
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest">Registered Bank Accounts</label>
                    <button type="button" onClick={handleAddAccount} className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition border border-emerald-100">
                      <Plus className="w-3.5 h-3.5" /> Add Account
                    </button>
                  </div>
                  
                  <div className="space-y-3">
                    {finance.registered_accounts.map((acc) => (
                      <div key={acc.id} className="flex flex-col sm:flex-row items-center gap-3 bg-slate-50/50 p-3 rounded-2xl border-2 border-slate-100">
                        <div className="w-full sm:w-1/2">
                          <input type="text" placeholder="Bank Name" value={acc.bank_name} onChange={(e) => handleAccountChange(acc.id, 'bank_name', e.target.value)} required className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white focus:border-emerald-600 outline-none font-semibold text-slate-800 text-sm transition" />
                        </div>
                        <div className="w-full sm:w-1/2 flex items-center gap-2">
                          <input type="text" placeholder="Account Number" value={acc.account_number} onChange={(e) => handleAccountChange(acc.id, 'account_number', e.target.value)} required className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white focus:border-emerald-600 outline-none font-semibold text-slate-800 text-sm transition" />
                          <button type="button" onClick={() => handleRemoveAccount(acc.id)} disabled={finance.registered_accounts.length === 1} className="w-11 h-11 shrink-0 flex items-center justify-center bg-white border border-slate-200 text-rose-500 rounded-xl hover:bg-rose-50 transition disabled:opacity-50">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* LOGIN HISTORY TABLE */}
        <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200 mt-6 md:mt-8 w-full overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-4">
              <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center">
                <History className="w-5 h-5 text-slate-600" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-800">Login History & Audit Trail</h2>
                <p className="text-[11px] text-slate-500 font-medium">Tracks successful and failed login/2FA attempts.</p>
              </div>
            </div>
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest bg-slate-50/50">
                    <th className="py-3.5 px-4 rounded-l-xl">Username</th>
                    <th className="py-3.5 px-4">Location</th>
                    <th className="py-3.5 px-4">Device / IP</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 rounded-r-xl text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                  {auditLogs.length > 0 ? auditLogs.map((log, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition">
                      <td className="py-3.5 px-4 font-bold text-slate-900">{log.username}</td>
                      <td className="py-3.5 px-4 text-slate-600">{log.location}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">{log.device_info} ({log.ip_address})</td>
                      <td className="py-3.5 px-4">
                        <span className={`px-3 py-1.5 rounded-lg text-[10px] font-bold ${
                          log.status === "Success" 
                            ? "bg-emerald-100/60 text-emerald-700 border border-emerald-200" 
                            : "bg-rose-100/60 text-rose-700 border border-rose-200"
                        }`}>
                          {log.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 font-mono text-right">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                    </tr>
                  )) : (
                     <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-400 font-medium">No login history recorded yet.</td>
                     </tr>
                  )}
                </tbody>
              </table>
            </div>
        </div>

      </div>

      {/* STICKY BOTTOM SAVE BAR */}
      <div className="sticky bottom-0 left-0 w-full bg-white/90 backdrop-blur-lg border-t border-slate-200 p-4 md:px-8 shadow-[0_-10px_30px_-15px_rgba(0,0,0,0.1)] z-40 mt-4">
        <div className="flex items-center justify-between w-full">
          <div className="hidden sm:block">
             <p className="text-sm font-bold text-slate-800">Unsaved Changes</p>
             <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Please save your configuration</p>
          </div>
          <button
            form="settings-form"
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-teal-800 hover:bg-teal-900 text-white font-bold text-sm px-8 py-3.5 rounded-xl transition shadow-lg shadow-teal-900/20 disabled:opacity-70"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
            {loading ? "Saving to Database..." : "Save All Configurations"}
          </button>
        </div>
      </div>
      
    </div>
  );
}