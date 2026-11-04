import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET() {
  try {
    // Await lagana zaroori hai Next.js ke naye versions mein
    const cookieStore = await cookies();
    const token = cookieStore.get("admin_token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized: No session found" },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { authenticated: true, message: "Session is valid" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Session Check Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}