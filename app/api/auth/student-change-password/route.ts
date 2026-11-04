import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { encryptPassword } from "@/lib/twoFactorCrypto"; // Assumes you have encryptPassword here

// MUST use Admin Key to bypass RLS and update credentials
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "", 
  {
    auth: {
      persistSession: false,
    }
  }
);

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);

    if (!body || !body.username || !body.newPassword) {
      return NextResponse.json(
        { error: "Username and new password are required." },
        { status: 400 }
      );
    }

    const { username, newPassword } = body;
    const cleanUsername = username.trim();
    const cleanPassword = newPassword.trim();

    if (cleanPassword.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    // 1. Password ko encrypt karein
    let finalPasswordToSave = cleanPassword;
    try {
      finalPasswordToSave = encryptPassword(cleanPassword);
    } catch (err) {
      console.warn("Encryption failed, falling back to plain text (Not Recommended)", err);
      // Agar encryptPassword function fail ho jaye to plain text use hoga (fallback)
    }

    // 2. Database me password update karein
    const { error: updateError } = await supabaseAdmin
      .from("student_credentials")
      .update({ 
        password: finalPasswordToSave,
        updated_at: new Date().toISOString()
      })
      .ilike("username", cleanUsername);

    if (updateError) {
      console.error("[CHANGE PASSWORD DB ERROR]:", updateError);
      return NextResponse.json(
        { error: "Failed to update password in database." },
        { status: 500 }
      );
    }

    return NextResponse.json({ 
      success: true, 
      message: "Password updated successfully." 
    });

  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error("[CHANGE PASSWORD SERVER ERROR]:", errorObj);
    return NextResponse.json(
      { error: errorObj.message || "Unknown server error" }, 
      { status: 500 }
    );
  }
}