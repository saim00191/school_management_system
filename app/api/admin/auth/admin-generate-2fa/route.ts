import { NextResponse } from "next/server";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { supabase } from "@/lib/supabase";
import { encryptSecret } from "@/lib/twoFactorCrypto";

interface AdminRecord {
  id: string;
  username: string;
  two_factor_enabled: boolean;
  admins?: {
    name?: string;
  } | null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { username?: string };
    const { username } = body;

    if (!username) {
      return NextResponse.json({ error: "Username is required" }, { status: 400 });
    }

    const cleanUsername = username.trim().toLowerCase();

    const { data: cred, error: fetchErr } = await supabase
      .from("admin_credentials")
      .select("id, username, two_factor_enabled, admins(name)")
      .eq("username", cleanUsername)
      .maybeSingle();

    if (fetchErr || !cred) {
       console.error("[API: generate-2fa] User not found.");
       return NextResponse.json({ error: "Admin not found" }, { status: 404 });
    }

    const typedCred = cred as AdminRecord;

    if (typedCred.two_factor_enabled) {
       console.error("[API: generate-2fa] 2FA already enabled.");
       return NextResponse.json({ error: "2FA already enabled" }, { status: 400 });
    }

    const adminName = typedCred.admins?.name ? `${typedCred.admins.name} (${cleanUsername})` : cleanUsername;

    const plainSecret = authenticator.generateSecret();
    const otpAuthUri = authenticator.keyuri(adminName, "Sakura SMS Admin", plainSecret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpAuthUri);

    const encryptedSecret = encryptSecret(plainSecret);

    const { error: updateErr } = await supabase
      .from("admin_credentials")
      .update({
        two_factor_secret: encryptedSecret,
        two_factor_enabled: false, // Remains false until verified
      })
      .eq("username", cleanUsername);

    if (updateErr) throw new Error("Failed to save secret to DB.");

    return NextResponse.json({
      qrCode: qrCodeDataUrl,
      manualKey: plainSecret,
    });
  } catch (err: unknown) {
    const errorObj = err as Error;
    console.error("[API: generate-2fa] Error:", errorObj);
    return NextResponse.json({ error: "Failed to create 2FA: " + (errorObj.message || "Unknown error") }, { status: 500 });
  }
}