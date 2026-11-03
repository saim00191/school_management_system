import { NextResponse } from "next/server";
import { authenticator } from "otplib";
import { supabase } from "@/lib/supabase";
import { decryptSecret } from "@/lib/twoFactorCrypto";

interface TeacherCredentialRow {
  two_factor_secret: string | null;
  last_used_totp_step: number | null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { teacherId?: string; code?: string | number } | null;

    if (!body) {
      return NextResponse.json({ error: "Missing JSON body" }, { status: 400 });
    }

    const { teacherId, code } = body;
    const cleanCode = code ? code.toString().trim() : "";

    if (!teacherId || !cleanCode || cleanCode.length !== 6) {
      return NextResponse.json(
        { error: "Teacher ID and 6-digit code are required." },
        { status: 400 }
      );
    }

    // 1. Fetch Stored Secret
    const { data: cred, error: credErr } = await supabase
      .from("teacher_credentials")
      .select("two_factor_secret, last_used_totp_step")
      .eq("teacher_id", teacherId)
      .maybeSingle();

    if (credErr || !cred) {
      return NextResponse.json({ error: "2FA secret record not found." }, { status: 404 });
    }

    const typedCred = cred as TeacherCredentialRow;

    if (!typedCred.two_factor_secret) {
      return NextResponse.json({ error: "2FA secret record not found." }, { status: 404 });
    }

    // 2. Decrypt Secret
    const plainSecret = decryptSecret(typedCred.two_factor_secret);

    // 3. Verify TOTP Code
    const currentStep = Math.floor(Date.now() / 30000);
    authenticator.options = { window: 1 };
    const isValid = authenticator.verify({ token: cleanCode, secret: plainSecret });

    if (!isValid) {
      return NextResponse.json({ error: "Incorrect 6-digit authentication code." }, { status: 400 });
    }

    // 4. Prevent Replay Attacks
    if (typedCred.last_used_totp_step && typedCred.last_used_totp_step >= currentStep) {
      return NextResponse.json(
        { error: "Code already used. Please wait for the next code." },
        { status: 400 }
      );
    }

    // 5. Update last used step in DB
    await supabase
      .from("teacher_credentials")
      .update({ last_used_totp_step: currentStep })
      .eq("teacher_id", teacherId);

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error("[Profile 2FA Verify] Error:", errorObj);
    return NextResponse.json(
      { error: "Server error during verification." },
      { status: 500 }
    );
  }
}