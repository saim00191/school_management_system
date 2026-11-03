import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { encryptPassword } from "@/lib/twoFactorCrypto";
import bcrypt from "bcryptjs";

const ADMIN_API_KEY = process.env.ADMIN_API_SECRET_KEY;

export async function POST(req: Request) {
  try {
    // Security check
    const authHeader = req.headers.get("x-admin-key");
    if (!ADMIN_API_KEY || authHeader !== ADMIN_API_KEY) {
      return NextResponse.json(
        { error: "Access Denied: Admin authorization required." },
        { status: 403 }
      );
    }

    const { data: creds, error } = await supabase
      .from("teacher_credentials")
      .select("id, username, teacher_id, teachers(emp_code, full_name)");

    if (error || !creds) {
      return NextResponse.json({ error: error?.message || "Failed to fetch credentials" }, { status: 500 });
    }

    const report = [];

    for (const item of creds) {
      const code = (item.teachers as { emp_code?: string })?.emp_code || item.username;
      const personalPassword = `tch@${code.toString().trim().toLowerCase()}`;
      
      const encrypted = encryptPassword(personalPassword);
      const hashed = await bcrypt.hash(personalPassword, 10);

      const { error: updErr } = await supabase
        .from("teacher_credentials")
        .update({
          encrypted_password: encrypted,
          password_hash: hashed,
        })
        .eq("id", item.id);

      if (!updErr) {
        report.push({
          username: item.username,
          realPassword: personalPassword,
        });
      }
    }

    return NextResponse.json({
      success: true,
      totalTeachers: report.length,
      credentials: report,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}