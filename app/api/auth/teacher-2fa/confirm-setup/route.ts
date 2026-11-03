import { NextResponse } from "next/server";
import { authenticator } from "otplib";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { supabase } from "@/lib/supabase";
import { decryptSecret } from "@/lib/twoFactorCrypto";

const JWT_SECRET = process.env.TWO_FACTOR_JWT_SECRET || "default_jwt_secret_change_in_env";

interface TeacherRecord {
  full_name?: string;
  emp_code?: string;
  [key: string]: unknown;
}

interface TeacherCredentialRow {
  id: string;
  teacher_id: string;
  username: string;
  two_factor_secret: string | null;
  two_factor_enabled: boolean;
}

export async function GET() {
  return NextResponse.json({ ok: true, endpoint: "teacher-2fa/confirm-setup" });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { username?: string; code?: string | number } | null;
    const { username, code } = body || {};

    const cleanUsername = username ? username.trim().toLowerCase() : "";
    const cleanCode = code ? code.toString().trim() : "";

    console.log("[confirm-setup] Received verification request:", { 
      cleanUsername, 
      codeReceived: cleanCode, 
      codeLength: cleanCode?.length 
    });

    if (!cleanUsername || !cleanCode || cleanCode.length !== 6) {
      console.warn("[confirm-setup] Invalid parameters received");
      return NextResponse.json(
        { error: "Valid username and 6-digit code are required." },
        { status: 400 }
      );
    }

    // 1. Fetch Saved Secret from Database
    const { data: cred, error: credErr } = await supabase
      .from("teacher_credentials")
      .select("id, teacher_id, username, two_factor_secret, two_factor_enabled")
      .eq("username", cleanUsername)
      .maybeSingle();

    if (credErr) {
      console.error("[confirm-setup] Supabase query error:", credErr);
      return NextResponse.json(
        { error: "Database error fetching credentials.", details: credErr.message },
        { status: 500 }
      );
    }

    if (!cred) {
      console.warn(`[confirm-setup] Account not found: "${cleanUsername}"`);
      return NextResponse.json(
        { error: `Faculty account "${cleanUsername}" not found. Please log in again.` },
        { status: 404 }
      );
    }

    const typedCred = cred as TeacherCredentialRow;

    if (!typedCred.two_factor_secret) {
      console.error(`[confirm-setup] two_factor_secret is NULL for "${cleanUsername}" in database.`);
      return NextResponse.json(
        { error: "2FA secret not initialized. Please refresh login and re-scan the QR code." },
        { status: 400 }
      );
    }

    // 2. Decrypt Secret
    let plainSecret = "";
    try {
      plainSecret = decryptSecret(typedCred.two_factor_secret);
    } catch (decErr: unknown) {
      const decErrorObj = decErr as Error;
      console.error("[confirm-setup] Decryption exception:", decErrorObj);
      return NextResponse.json(
        { error: "Failed to decrypt two-factor secret.", details: decErrorObj.message },
        { status: 500 }
      );
    }

    // 3. Verify TOTP Code
    authenticator.options = { window: 1 };
    const isValid = authenticator.verify({ token: cleanCode, secret: plainSecret });

    if (!isValid) {
      console.warn(`[confirm-setup] TOTP verification rejected for code: "${cleanCode}"`);
      return NextResponse.json(
        { error: "Incorrect 6-digit code. Check your authenticator app time and code." },
        { status: 400 }
      );
    }

    // 4. Activate 2FA in Database
    const currentStep = Math.floor(Date.now() / 30000);
    const { error: updateErr } = await supabase
      .from("teacher_credentials")
      .update({
        two_factor_enabled: true,
        last_used_totp_step: currentStep,
        last_login: new Date().toISOString(),
      })
      .eq("username", cleanUsername);

    if (updateErr) {
      console.error("[confirm-setup] Failed to activate 2FA in DB:", updateErr);
      return NextResponse.json(
        { error: "Failed to update 2FA status in database.", details: updateErr.message },
        { status: 500 }
      );
    }

    // 5. Fetch Profile Details
    const { data: teacherProfile } = await supabase
      .from("teachers")
      .select("*")
      .eq("id", typedCred.teacher_id)
      .maybeSingle();

    const typedTeacherProfile = teacherProfile as TeacherRecord | null;

    // 6. Issue Device Trust Token (2 minutes)
    const userAgent = req.headers.get("user-agent") || "";
    const uaHash = crypto.createHash("sha256").update(userAgent).digest("hex");
    const deviceTrustToken = jwt.sign(
      { username: cleanUsername, uaHash },
      JWT_SECRET,
      { expiresIn: "2m" }
    );

    const response = NextResponse.json({
      success: true,
      teacher: typedTeacherProfile || { id: typedCred.teacher_id, username: cleanUsername },
      message: "2FA successfully activated.",
    });

    // Set 7-day Session Cookie
    response.cookies.set(
      "teacher_session",
      JSON.stringify({
        id: typedCred.teacher_id,
        username: typedCred.username,
        name: typedTeacherProfile?.full_name || cleanUsername,
        empCode: typedTeacherProfile?.emp_code || cleanUsername,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      }
    );

    // Set 2-minute Device Trust Cookie
    response.cookies.set("teacher_2fa_trust", deviceTrustToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 2 * 60,
      path: "/",
    });

    return response;
  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error("[confirm-setup] Unhandled Server Exception:", errorObj);
    return NextResponse.json(
      { error: "Server error confirming 2FA: " + (errorObj.message || "Unknown error") },
      { status: 500 }
    );
  }
}