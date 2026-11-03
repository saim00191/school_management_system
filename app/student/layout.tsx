import StudentAuthGuard from "@/components/student-portal/StudentAuthGuard";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <StudentAuthGuard>{children}</StudentAuthGuard>;
}