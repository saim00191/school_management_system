import { NextResponse } from "next/server";
import { authenticator } from "otplib";
import jwt, { JwtPayload } from "jsonwebtoken";
import crypto from "crypto";
import { supabase } from "@/lib/supabase";
import { decryptSecret } from "@/lib/twoFactorCrypto";

const JWT_SECRET = process.env.TWO_FACTOR_JWT_SECRET || "default_jwt_secret_change_in_env";

interface TeacherJwtPayload extends JwtPayload {
  type: string;
  username: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { tempToken?: string; code?: string | number };
    const { tempToken, code } = body;
    const cleanCode = code ? code.toString().trim() : "";

    if (!tempToken || !cleanCode || cleanCode.length !== 6) {
      console.warn("[2FA Verify] Missing token or invalid code length");
      return NextResponse.json(
        { error: "Temporary token and 6-digit code are required." },
        { status: 400 }
      );
    }

    // 1. Verify Temporary Pending Token
    let decoded: TeacherJwtPayload;
    try {
      const verified = jwt.verify(tempToken, JWT_SECRET);
      if (typeof verified === "string" || !("type" in verified) || verified.type !== "teacher_2fa_pending") {
        throw new Error("Invalid token scope.");
      }
      decoded = verified as TeacherJwtPayload;
    } catch (jwtErr: unknown) {
      const errorObj = jwtErr as Error;
      console.warn("[2FA Verify] Temp token expired or invalid:", errorObj.message);
      return NextResponse.json(
        { error: "Authentication session expired. Please sign in again." },
        { status: 401 }
      );
    }

    const cleanUsername = decoded.username;

    // 2. Fetch Stored Secret & Replay State
    const { data: cred, error: credErr } = await supabase
      .from("teacher_credentials")
      .select("id, teacher_id, username, two_factor_secret, last_used_totp_step, two_factor_enabled")
      .eq("username", cleanUsername)
      .maybeSingle();

    if (credErr || !cred || !cred.two_factor_secret) {
      console.error("[2FA Verify] Account or secret missing:", { credErr, cred });
      return NextResponse.json(
        { error: "2FA secret record not found." },
        { status: 404 }
      );
    }

    // 3. Decrypt Secret
    const plainSecret = decryptSecret(cred.two_factor_secret);

    // 4. Check Replay Prevention
    const currentStep = Math.floor(Date.now() / 30000);
    authenticator.options = { window: 1 };
    const isValid = authenticator.verify({ token: cleanCode, secret: plainSecret });

    if (!isValid) {
      console.warn(`[2FA Verify] Code mismatch for "${cleanUsername}"`);
      return NextResponse.json(
        { error: "Incorrect 6-digit authentication code." },
        { status: 400 }
      );
    }

    if (cred.last_used_totp_step && cred.last_used_totp_step >= currentStep) {
      console.warn(`[2FA Verify] Code replay detected for "${cleanUsername}"`);
      return NextResponse.json(
        { error: "This authentication code has already been used. Please wait for the next 30-second code." },
        { status: 400 }
      );
    }

    // 5. Update DB Replay Tracker
    await supabase
      .from("teacher_credentials")
      .update({
        last_used_totp_step: currentStep,
        last_login: new Date().toISOString(),
      })
      .eq("username", cleanUsername);

    // 6. Fetch Profile
    const { data: teacherProfile } = await supabase
      .from("teachers")
      .select("*")
      .eq("id", cred.teacher_id)
      .maybeSingle();

    // 7. Issue Device Trust Token (2 minutes)
    const userAgent = req.headers.get("user-agent") || "";
    const uaHash = crypto.createHash("sha256").update(userAgent).digest("hex");
    const deviceTrustToken = jwt.sign(
      { username: cleanUsername, uaHash },
      JWT_SECRET,
      { expiresIn: "2m" }
    );

    const response = NextResponse.json({
      success: true,
      teacher: teacherProfile,
    });

    const teacherData = teacherProfile as { full_name?: string; emp_code?: string } | null;
    response.cookies.set(
      "teacher_session",
      JSON.stringify({
        id: cred.teacher_id,
        username: cred.username,
        name: teacherData?.full_name || cleanUsername,
        empCode: teacherData?.emp_code || cleanUsername,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      }
    );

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
    console.error("[2FA Verify] Unhandled Server Exception:", errorObj);
    return NextResponse.json(
      { error: "Server error during verification: " + (errorObj.message || "Unknown error") },
      { status: 500 }
    );
  }
}