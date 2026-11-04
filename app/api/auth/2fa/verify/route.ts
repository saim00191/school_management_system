import { NextResponse } from "next/server";
import { authenticator } from "otplib";
import jwt, { JwtPayload } from "jsonwebtoken";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { decryptSecret } from "@/lib/twoFactorCrypto";

const JWT_SECRET = process.env.TWO_FACTOR_JWT_SECRET || "";

// MUST use Admin Key to bypass RLS for DB operations
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "", 
  {
    auth: {
      persistSession: false,
    }
  }
);

interface JwtChallengePayload extends JwtPayload {
  purpose: string;
  username: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { tempToken?: string; code?: string; username?: string; action?: string };
    const { tempToken, code, username, action } = body;

    // 1. Basic Validation for Code
    if (!code || code.length !== 6) {
      return NextResponse.json(
        { error: "A valid 6-digit code is required." },
        { status: 400 }
      );
    }

    // 2. We need EITHER tempToken OR username (for in-session actions like viewing password)
    if (!tempToken && !username) {
      return NextResponse.json(
        { error: "Authentication token or username is required." },
        { status: 400 }
      );
    }

    let finalUsername = username?.trim();

    // 3. If tempToken exists (Login or Password Change Step 1), decode it
    if (tempToken) {
      try {
        const verified = jwt.verify(tempToken, JWT_SECRET);
        if (typeof verified === "string" || !("purpose" in verified) || verified.purpose !== "2FA_LOGIN_CHALLENGE") {
          throw new Error("Invalid challenge purpose");
        }
        const decoded = verified as JwtChallengePayload;
        finalUsername = decoded.username;
      } catch {
        return NextResponse.json(
          { error: "Session expired. Please enter your password again." },
          { status: 401 }
        );
      }
    }

    if (!finalUsername) {
      return NextResponse.json(
        { error: "Username could not be determined." },
        { status: 400 }
      );
    }

    // 4. Fetch credentials record from database using Admin Client
    const { data: cred, error: credError } = await supabaseAdmin
      .from("student_credentials")
      .select("student_id, username, two_factor_secret, last_used_totp_step, students(*)")
      .ilike("username", finalUsername)
      .maybeSingle();

    if (credError || !cred || !cred.two_factor_secret) {
      console.error("[2FA VERIFY DB ERROR]:", credError || "No security profile found");
      return NextResponse.json(
        { error: "Security profile not found. Please contact administration." },
        { status: 404 }
      );
    }

    // 5. Decrypt secret & verify code
    let plainSecret = "";
    try {
      plainSecret = decryptSecret(cred.two_factor_secret);
    } catch (err) {
      console.error("[2FA DECRYPT SECRET ERROR]:", err);
      return NextResponse.json(
        { error: "Failed to read security configuration. Please reset 2FA." },
        { status: 500 }
      );
    }
    
    authenticator.options = { window: 1 };
    const isValid = authenticator.verify({ token: code, secret: plainSecret });

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid code. Check Google Authenticator." },
        { status: 400 }
      );
    }

    // 6. Prevent Replay Attack
    const currentStep = Math.floor(Date.now() / 30000);
    if (cred.last_used_totp_step && cred.last_used_totp_step >= currentStep) {
      return NextResponse.json(
        { error: "Code already used. Wait for the next 30-second code." },
        { status: 400 }
      );
    }

    // Update step and timestamp
    await supabaseAdmin
      .from("student_credentials")
      .update({
        last_used_totp_step: currentStep,
        last_login: new Date().toISOString(),
      })
      .eq("username", cred.username);

    // If the action is just to view the password inside the portal, we don't need to issue login cookies again
    if (action === "view_password") {
       return NextResponse.json({ success: true, message: "Verification successful." });
    }

    // 7. Generate 30-minute device trust token (bound to browser)
    const userAgent = req.headers.get("user-agent") || "";
    const uaHash = crypto.createHash("sha256").update(userAgent).digest("hex");

    const deviceTrustToken = jwt.sign(
      { username: cred.username, uaHash },
      JWT_SECRET,
      { expiresIn: "30m" }
    );

    // 8. Response & Set Cookies (For actual login)
    const response = NextResponse.json({
      success: true,
      student: cred.students,
    });

    const studentData = Array.isArray(cred.students) ? cred.students[0] : cred.students;
    
    response.cookies.set(
      "student_session",
      JSON.stringify({
        id: cred.student_id,
        rollNo: (studentData as any)?.roll_no || cred.username,
        name: (studentData as any)?.name,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      }
    );

    response.cookies.set("device_2fa_trust", deviceTrustToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 60,
      path: "/",
    });

    return response;
  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error("[2FA Verification Server Error]:", errorObj);
    return NextResponse.json(
      { error: "Verification failed. Please try again." },
      { status: 500 }
    );
  }
}