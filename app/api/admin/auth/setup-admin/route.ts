import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";

export async function GET() {
  try {
    const password_hash = await bcrypt.hash("admin123", 10);
    
    // Create Profile
    const { data: adminProfile, error: profileErr } = await supabase
      .from("admins").insert([{ name: "Super Admin" }]).select().single();
    if (profileErr) throw profileErr;

    // Create Credentials
    const { error: credErr } = await supabase
      .from("admin_credentials").insert([{
        username: "admin",
        password_hash: password_hash,
        two_factor_enabled: false,
        admin_profile_id: adminProfile.id
      }]);
    if (credErr) throw credErr;

    return NextResponse.json({ success: true, message: "Admin created!" });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}