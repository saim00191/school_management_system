import { NextResponse } from "next/server";
import * as otplib from "otplib";
import QRCode from "qrcode";
import { supabase } from "@/lib/supabase";
import { encryptSecret } from "@/lib/twoFactorCrypto";

// Define an interface for otplib structure compatibility
interface OtplibAuthenticator {
  generateSecret: () => string;
  keyuri: (accountName: string, issuer: string, secret: string) => string;
  [key: string]: unknown;
}

const authenticator = (
  (otplib as unknown as { authenticator?: OtplibAuthenticator }).authenticator ||
  (otplib as unknown as { default?: { authenticator?: OtplibAuthenticator } }).default?.authenticator ||
  otplib
) as OtplibAuthenticator;

interface RequestBody {
  username?: string;
}

interface TeacherCredentialRow {
  id: string;
  teacher_id: string;
  username: string;
}

interface TeacherProfileRow {
  full_name: string | null;
  emp_code: string | null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as RequestBody;
    const { username } = body;
    const cleanUsername = username?.trim().toLowerCase();


    if (!cleanUsername) {
      return NextResponse.json(
        { error: "Username is required for 2FA setup." },
        { status: 400 }
      );
    }

    // 1. Fetch Teacher Record
    const { data: cred, error: credErr } = await supabase
      .from("teacher_credentials")
      .select("id, teacher_id, username")
      .ilike("username", cleanUsername)
      .maybeSingle();

    if (credErr || !cred) {
      console.error("[2FA Setup] Teacher credential lookup failed:", { credErr, cred });
      return NextResponse.json(
        { error: "Faculty account not found." },
        { status: 404 }
      );
    }

    const typedCred = cred as TeacherCredentialRow;

    // 2. Fetch Teacher Profile for Authenticator label
    const { data: teacherProfile } = await supabase
      .from("teachers")
      .select("full_name, emp_code")
      .eq("id", typedCred.teacher_id)
      .maybeSingle();

    const typedProfile = teacherProfile as TeacherProfileRow | null;

    // 3. Generate Secret & Encrypt
    const plainSecret = authenticator.generateSecret();
    const encryptedSecret = encryptSecret(plainSecret);

    // 4. Update by primary key ID (Guaranteed target)
    const { data: updateData, error: updateErr } = await supabase
      .from("teacher_credentials")
      .update({
        two_factor_secret: encryptedSecret,
        two_factor_enabled: false,
      })
      .eq("id", typedCred.id)
      .select();

    console.log("[2FA Setup] DB Update Response:", {
      affectedRows: updateData?.length || 0,
      updatedRecord: updateData,
      updateErr,
    });

    if (updateErr || !updateData || updateData.length === 0) {
      console.error("[2FA Setup] FAILED to persist secret. RLS or permissions blocking update!");
      return NextResponse.json(
        { 
          error: "Database rejected the secret update. Check Supabase RLS permissions.",
          details: updateErr?.message || "0 rows modified"
        },
        { status: 500 }
      );
    }

    // 5. Build OTP URI & QR Code
    const teacherName = typedProfile?.full_name || "Faculty";
    const accountName = `${teacherName} (${cleanUsername})`;
    const issuer = "Learning Grove SMS";

    const otpAuthUri = authenticator.keyuri(accountName, issuer, plainSecret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpAuthUri);

    return NextResponse.json({
      qrCode: qrCodeDataUrl,
      manualKey: plainSecret,
    });
  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error("[2FA Setup] Unhandled Server Exception:", errorObj);
    return NextResponse.json(
      { error: "Server error during 2FA setup: " + (errorObj.message || "Unknown error") },
      { status: 500 }
    );
  }
}