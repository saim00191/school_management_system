// app/not-found.tsx
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Home, Compass } from 'lucide-react';

export default function NotFound() {
  const router = useRouter();

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#f8fafc] text-[#0f172a] flex items-center justify-center px-6 selection:bg-[#0f766e]/15 selection:text-[#0f766e]">
      {/* Background Animated Gradient Blobs */}
      <div 
        aria-hidden="true" 
        className="pointer-events-none absolute -top-40 -left-40 h-96 w-96 rounded-full bg-[#0f766e]/10 blur-3xl animate-pulse"
        style={{ animationDuration: '8s' }} 
      />
      <div 
        aria-hidden="true" 
        className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-[#0f766e]/8 blur-3xl animate-pulse"
        style={{ animationDuration: '10s' }} 
      />

      {/* Subtle Background Grid */}
      <div 
        aria-hidden="true" 
        className="pointer-events-none absolute inset-0 opacity-[0.4] [mask-image:radial-gradient(ellipse_at_center,white_20%,transparent_75%)]"
        style={{
          backgroundImage: 'radial-gradient(#e2e8f0 1.5px, transparent 1.5px)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="relative z-10 flex max-w-md flex-col items-center text-center animate-in fade-in zoom-in-95 duration-700 ease-out">
        {/* Floating Icon Badge */}
        <div className="relative mb-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#e2e8f0] bg-white/80 shadow-sm backdrop-blur-md transition-transform duration-500 hover:rotate-6">
            <Compass className="h-8 w-8 text-[#0f766e] animate-[spin_12s_linear_infinite]" />
          </div>
          <div className="absolute -inset-1 -z-10 rounded-2xl bg-[#0f766e]/10 blur-sm" />
        </div>

        {/* Large Decorative 404 Display */}
        <h1 className="select-none text-8xl font-black tracking-tight text-[#0f172a] sm:text-9xl">
          4
          <span className="inline-block transition-transform duration-300 hover:scale-110 text-[#0f766e]">
            0
          </span>
          4
        </h1>

        {/* Headline & Description */}
        <h2 className="mt-3 text-xl font-semibold tracking-tight text-[#0f172a] sm:text-2xl">
          Page not found
        </h2>
        <p className="mt-2 text-sm text-[#0f172a]/60 leading-relaxed max-w-xs">
          The page you are looking for doesn’t exist or has been moved to a new destination.
        </p>

        {/* Actions */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 w-full">
          <button
            onClick={() => router.back()}
            className="group inline-flex items-center justify-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-5 py-2.5 text-sm font-medium text-[#0f172a] shadow-xs transition-all duration-200 hover:bg-[#f8fafc] hover:border-[#0f172a]/20 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
            Go back
          </button>

          <Link
            href="/"
            className="group inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f766e] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:bg-[#0f766e]/90 hover:shadow-md hover:shadow-[#0f766e]/20 active:scale-95"
          >
            <Home className="h-4 w-4 transition-transform duration-200 group-hover:scale-105" />
            Take me home
          </Link>
        </div>
      </div>
    </main>
  );
}