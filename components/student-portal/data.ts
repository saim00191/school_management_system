export type NavItem = { href: string; label: string; icon: string };
export const navItems: NavItem[] = [
  { href: "/student", label: "Dashboard", icon: "LayoutDashboard" },
  { href: "/student/profile", label: "Profile", icon: "UserRound" },
  { href: "/student/timetable", label: "Timetable", icon: "CalendarDays" },
  { href: "/student/diary", label: "Diary", icon: "BookOpen" },
  {href: "/student/exam-results", label: "Exam Results", icon: "GraduationCap" },
  { href: "/student/attendance", label: "Attendance", icon: "ClipboardCheck" },
  { href: "/student/academics", label: "Academics", icon: "BookOpen" },
  { href: "/student/assignments", label: "Assignments", icon: "FileText" },
  {
    href: "/student/examinations",
    label: "Examinations",
    icon: "GraduationCap",
  },
  { href: "/student/fees", label: "Fees & Invoices", icon: "Receipt" },
  { href: "/student/notices", label: "Notice Board", icon: "BellRing" },
  { href: "/student/report-issue", label: "Report Issue", icon: "LifeBuoy" },
];
export const student = {
  name: "Ayesha Khan",
  initials: "AK",
  grade: "Grade 10 - Blue",
  roll: "24",
  admission: "SMS-2021-024",
};
export const subjects = [
  "Mathematics",
  "Physics",
  "English",
  "Chemistry",
  "Computer Science",
  "Urdu",
];
export const schedule = [
  {
    time: "08:00 - 08:45",
    subject: "Mathematics",
    code: "MTH-401",
    teacher: "Mr. Hamza",
    room: "Lab 2",
    status: "Completed",
  },
  {
    time: "08:50 - 09:35",
    subject: "Physics",
    code: "PHY-402",
    teacher: "Ms. Sana",
    room: "Room 14",
    status: "In Progress",
  },
  {
    time: "09:40 - 10:25",
    subject: "English",
    code: "ENG-403",
    teacher: "Ms. Hira",
    room: "Room 07",
    status: "Upcoming",
  },
  {
    time: "10:45 - 11:30",
    subject: "Computer Science",
    code: "CSC-404",
    teacher: "Mr. Bilal",
    room: "ICT Lab",
    status: "Upcoming",
  },
];
export const assignments = [
  {
    title: "Quadratic Equations Worksheet",
    subject: "Mathematics",
    teacher: "Mr. Hamza",
    due: "Oct 14, 2026",
    marks: "20",
    status: "Pending",
  },
  {
    title: "Motion & Forces Lab Report",
    subject: "Physics",
    teacher: "Ms. Sana",
    due: "Oct 16, 2026",
    marks: "25",
    status: "Pending",
  },
  {
    title: "The Great Gatsby Reflection",
    subject: "English",
    teacher: "Ms. Hira",
    due: "Oct 08, 2026",
    marks: "20",
    status: "Graded",
    score: "18/20",
  },
];
export const notices = [
  {
    title: "Mid-term examination schedule published",
    category: "Academic",
    priority: "Urgent",
    date: "Oct 10, 2026",
    text: "Please review the updated date sheet and arrive 15 minutes before your paper.",
  },
  {
    title: "Science fair registrations open",
    category: "Circulars",
    priority: "Important",
    date: "Oct 08, 2026",
    text: "Teams of up to three students may register with their class teacher.",
  },
  {
    title: "Founders Day holiday",
    category: "Holidays",
    priority: "General",
    date: "Oct 21, 2026",
    text: "The campus will remain closed for the annual Founders Day holiday.",
  },
];
export const invoices = [
  {
    id: "INV-1026",
    title: "Monthly Tuition - October 2026",
    due: "Oct 12, 2026",
    amount: "PKR 18,500",
    fine: "—",
    status: "Unpaid",
  },
  {
    id: "INV-0926",
    title: "Monthly Tuition - September 2026",
    due: "Sep 12, 2026",
    amount: "PKR 18,500",
    fine: "PKR 500",
    status: "Overdue",
  },
  {
    id: "INV-0826",
    title: "Monthly Tuition - August 2026",
    due: "Aug 12, 2026",
    amount: "PKR 18,500",
    fine: "—",
    status: "Paid",
  },
];
export const tickets = [
  {
    id: "#TKT-9042",
    subject: "Correction needed in attendance record",
    category: "Attendance Correction",
    status: "In Progress",
    date: "Oct 09, 2026",
    response:
      "The class teacher has been notified and will review the register.",
  },
  {
    id: "#TKT-8991",
    subject: "Library access card replacement",
    category: "Facilities",
    status: "Resolved",
    date: "Sep 28, 2026",
    response: "A replacement card is ready at the library desk.",
  },
];
export const cn = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(" ");
export const iconMap: Record<string, string> = Object.fromEntries(
  navItems.map((item) => [item.label, item.icon]),
);
