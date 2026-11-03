import React from 'react'
import TeacherAuthGuard from '@/components/teacher-portal/TeacherAuthGuard'

export const metadata = {
  title: 'Teacher Portal | Learning Grove',
  description: 'Teacher day-to-day workspace and management dashboard',
}

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <TeacherAuthGuard>{children}</TeacherAuthGuard>
    </div>
  )
}