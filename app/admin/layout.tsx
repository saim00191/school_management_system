"use client";

import { usePathname } from "next/navigation";
import {
  Sidebar,
  Topbar,
  SidebarProvider,
  useSidebar,
} from "@/components/portal/sidebar";
import AuthGuard from "./AuthGuard"; // Adjust import path

function LayoutContent({ children }: { children: React.ReactNode }) {
  const { collapsed } = useSidebar();
  const pathname = usePathname();

  // Agar user Login page par hai, toh Sidebar aur Topbar mat dikhao
  if (pathname === "/admin/login") {
    return <main className="min-h-screen bg-slate-50">{children}</main>;
  }

  // Baki tamaam admin pages ke liye Sidebar aur Topbar dikhao
  return (
    <div className="min-h-screen bg-slate-50/70 overflow-x-hidden">
      <Sidebar />
      <div
        className={`flex min-h-screen flex-col transition-all duration-300 ease-in-out ${
          collapsed ? "lg:pl-20" : "lg:pl-64"
        }`}
      >
        <Topbar />
        <main className="w-full flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1600px] w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();

  // Agar Login page hai, toh AuthGuard aur SidebarProvider ko bypass kar dein
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  // Normal pages par AuthGuard check lagayen
  return (
    <AuthGuard>
      <SidebarProvider>
        <LayoutContent>{children}</LayoutContent>
      </SidebarProvider>
    </AuthGuard>
  );
}