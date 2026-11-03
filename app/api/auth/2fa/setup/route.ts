import { NextResponse } from "next/server";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { supabase } from "@/lib/supabase";
import { encryptSecret } from "@/lib/twoFactorCrypto";

interface StudentProfile {
  name?: string | null;
  roll_no?: string | null;
}

interface CredentialRow {
  id: string;
  username: string;
  two_factor_enabled: boolean;
  students?: StudentProfile | StudentProfile[] | null;
}

export async function POST(req: Request) {
  try {
    if (!supabase) {
      return NextResponse.json(
        { error: "Database connection is not initialized. Please verify your Supabase configuration." },
        { status: 500 }
      );
    }

    const body = (await req.json()) as { username?: string };
    const { username } = body;

    if (!username) {
      return NextResponse.json({ error: "Username is required" }, { status: 400 });
    }

    const cleanUsername = username.trim().toLowerCase();

    // 1. Fetch credentials aur sath student profile ka naam
    const { data: cred, error: fetchErr } = await supabase
      .from("student_credentials")
      .select("id, username, two_factor_enabled, students(name, roll_no)")
      .eq("username", cleanUsername)
      .maybeSingle();

    if (fetchErr || !cred) {
      return NextResponse.json({ error: "Student credentials not found" }, { status: 404 });
    }

    const typedCred = cred as CredentialRow;

    if (typedCred.two_factor_enabled) {
      return NextResponse.json(
        { error: "2FA is already enabled for this account" },
        { status: 400 }
      );
    }

    // 2. Student ka display label banayein (e.g. "Muhammad Ali (g-1048)")
    const studentRecords = Array.isArray(typedCred.students)
      ? typedCred.students[0]
      : typedCred.students;
      
    const studentName = studentRecords?.name ? `${studentRecords.name} (${cleanUsername})` : cleanUsername;

    // 3. Secret & QR Code generate karein
    const plainSecret = authenticator.generateSecret();
    const otpAuthUri = authenticator.keyuri(studentName, "Sakura SMS", plainSecret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpAuthUri);

    // 4. Encrypted Secret save karein
    const encryptedSecret = encryptSecret(plainSecret);

    const { error: updateErr } = await supabase
      .from("student_credentials")
      .update({
        two_factor_secret: encryptedSecret,
        two_factor_enabled: false,
      })
      .eq("username", cleanUsername);

    if (updateErr) {
      return NextResponse.json({ error: "Failed to save security secret" }, { status: 500 });
    }

    return NextResponse.json({
      qrCode: qrCodeDataUrl,
      manualKey: plainSecret,
    });
  } catch (err: unknown) {
    const errorObj = err as Error;
    return NextResponse.json({ error: "Failed to create 2FA setup: " + errorObj.message }, { status: 500 });
  }
}