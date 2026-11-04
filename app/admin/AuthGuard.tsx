"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const verifySession = async () => {
      try {
        // Replace this with your actual endpoint that checks if the admin cookie/token is valid
        const response = await fetch("/api/admin/auth/check-session"); 

        if (response.ok) {
          setIsAuthenticated(true);
        } else {
          router.replace("/admin/login");
        }
      } catch (error) {
        console.error("Auth check failed", error);
        router.replace("/admin/login");
      }
    };

    // If we are already on the login page, don't run the guard to prevent infinite loops
    if (pathname === "/admin/login") {
      setIsAuthenticated(true); 
    } else {
      verifySession();
    }
  }, [router, pathname]);

  // Show a loading spinner while checking authentication
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-teal-700 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return <>{children}</>;
}