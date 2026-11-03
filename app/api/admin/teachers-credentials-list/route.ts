import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { decryptPassword } from "@/lib/twoFactorCrypto";

const ADMIN_API_KEY = process.env.ADMIN_MASTER_KEY;

interface TeacherRelation {
  full_name?: string;
  emp_code?: string;
  phone?: string;
}

interface TeacherCredentialRow {
  id: string;
  username: string;
  encrypted_password?: string | null;
  two_factor_enabled?: boolean;
  teachers?: TeacherRelation | TeacherRelation[] | null;
}

interface StudentCredentialRow {
  id: string;
  student_id?: string;
  username: string;
  password?: string | null;
  is_active?: boolean;
  two_factor_enabled?: boolean;
  created_at?: string;
}

export async function GET(req: Request) {
  try {
    // 1. Validate Admin Key
    const authHeader = req.headers.get("x-admin-key");

    if (!ADMIN_API_KEY || authHeader !== ADMIN_API_KEY) {
      return NextResponse.json(
        { error: "Access Denied: Invalid or missing admin authorization." },
        { status: 403 }
      );
    }

    // 2. Fetch both teachers and students concurrently from Supabase
    const [teachersResult, studentsResult] = await Promise.all([
      supabase
        .from("teacher_credentials")
        .select(`
          id,
          username,
          encrypted_password,
          two_factor_enabled,
          teachers (
            full_name,
            emp_code,
            phone
          )
        `)
        .order("username", { ascending: true }),

      supabase
        .from("student_credentials")
        .select(`
          id,
          student_id,
          username,
          password,
          is_active,
          two_factor_enabled,
          created_at
        `)
        .order("username", { ascending: true }),
    ]);

    if (teachersResult.error) {
      console.error("[teachers-credentials-list] Teachers DB Error:", teachersResult.error);
      return NextResponse.json({ error: teachersResult.error.message }, { status: 500 });
    }

    if (studentsResult.error) {
      console.error("[teachers-credentials-list] Students DB Error:", studentsResult.error);
      return NextResponse.json({ error: studentsResult.error.message }, { status: 500 });
    }

    // 3. Process & Decrypt Teachers Passwords
    const rawTeachers = (teachersResult.data || []) as TeacherCredentialRow[];
    const decryptedTeachers = rawTeachers.map((item) => {
      let realPassword = "Not Set";
      if (item.encrypted_password) {
        try {
          realPassword = decryptPassword(item.encrypted_password);
        } catch {
          realPassword = "Decryption Failed";
        }
      }

      const teacherInfo = Array.isArray(item.teachers) ? item.teachers[0] : item.teachers;

      return {
        id: item.id,
        username: item.username,
        fullName: teacherInfo?.full_name || "N/A",
        empCode: teacherInfo?.emp_code || item.username,
        phone: teacherInfo?.phone || "N/A",
        realPassword,
        twoFactorStatus: item.two_factor_enabled ? "Active" : "Pending Setup",
      };
    });

    // 4. Process & Decrypt Students Passwords
    const rawStudents = (studentsResult.data || []) as StudentCredentialRow[];
    const decryptedStudents = rawStudents.map((item) => {
      let cleanPassword = "Not Set";
      if (item.password) {
        try {
          // Ab jab students ka password encrypted save hoga, yeh easily decrypt ho jaye ga
          cleanPassword = decryptPassword(item.password);
        } catch {
          // Fallback agar koi purana password plain text ya unencrypted ho
          cleanPassword = item.password;
        }
      }

      return {
        id: item.id,
        studentId: item.student_id || "N/A",
        username: item.username,
        password: cleanPassword, // Clean / Decrypted password
        isActive: item.is_active ?? true,
        twoFactorEnabled: item.two_factor_enabled ?? false,
        createdAt: item.created_at || new Date().toISOString(),
      };
    });

    // 5. Return both lists together
    return NextResponse.json({
      success: true,
      teachers: decryptedTeachers,
      students: decryptedStudents,
    });
  } catch (err: unknown) {
    const errorObj = err as Error;
    return NextResponse.json({ error: errorObj.message || "Unknown server error" }, { status: 500 });
  }
}