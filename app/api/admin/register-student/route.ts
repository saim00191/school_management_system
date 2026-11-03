import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { encryptPassword } from "@/lib/twoFactorCrypto";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { studentId, rollNo, rawPassword, studentData, feeData } = body;

    // 1. Encrypt password safely on the server side
    const encryptedPassword = encryptPassword(rawPassword);

    // 2. Insert or update student record in 'students' table
    const { error: studentError } = await supabase
      .from("students")
      .upsert(studentData, { onConflict: "id" });

    if (studentError) {
      console.error("Student insert error:", studentError);
      throw new Error(studentError.message);
    }

    // 3. Insert or update login credentials with encrypted password
    const { error: credError } = await supabase
      .from("student_credentials")
      .upsert(
        {
          student_id: studentId,
          username: rollNo.trim().toLowerCase(),
          password: encryptedPassword,
          is_active: true,
        },
        { onConflict: "student_id" }
      );

    if (credError) {
      console.error("Credentials insert error:", credError);
      throw new Error(credError.message);
    }

    // 4. Create initial fee invoice
    if (feeData) {
      const { error: feeError } = await supabase
        .from("student_fees")
        .insert(feeData);

      if (feeError) {
        console.error("Fee insert error:", feeError);
        // Fee error ko non-fatal rakh sakte hain ya throw kar sakte hain
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error("[register-student] Error:", err);
    return NextResponse.json({ error: (err as Error).message || "Internal Server Error" }, { status: 500 });
  }
}