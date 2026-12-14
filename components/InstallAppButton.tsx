'use client'

import { useEffect, useState } from 'react'
import { Download, Smartphone } from 'lucide-react'

export default function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)
  const [isIOS, setIsIOS] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.error('SW registration failed:', err)
      })
    }

    const checkStandalone = () => {
      const standaloneMatch = window.matchMedia('(display-mode: standalone)').matches
      const iosStandalone = Boolean((window.navigator as any).standalone)
      setIsStandalone(standaloneMatch || iosStandalone)
    }

    checkStandalone()

    const mediaQuery = window.matchMedia('(display-mode: standalone)')
    mediaQuery.addEventListener('change', checkStandalone)

    const userAgent = window.navigator.userAgent.toLowerCase()
    setIsIOS(/iphone|ipad|ipod/.test(userAgent))

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e)
    }

    const handleAppInstalled = () => {
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      mediaQuery.removeEventListener('change', checkStandalone)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const handleInstallClick = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setDeferredPrompt(null)
    }
  }

  if (isStandalone) return null

  return (
    <div className="mt-6 flex flex-col items-center gap-2.5">
      {deferredPrompt && (
        <button
          type="button"
          onClick={handleInstallClick}
          className="group inline-flex items-center gap-2.5 px-5 py-2.5 bg-[#0f766e] hover:bg-teal-800 active:scale-[0.98] text-white text-sm font-medium rounded-xl shadow-md shadow-teal-900/15 hover:shadow-lg hover:shadow-teal-900/20 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
        >
          <Download
            size={17}
            className="transition-transform duration-200 group-hover:translate-y-0.5"
          />
          <span>Install Mobile App</span>
        </button>
      )}

      {isIOS && !deferredPrompt && (
        <div className="inline-flex items-center gap-2 text-xs text-[#0f172a] bg-[#f8fafc] border border-[#e2e8f0] px-3.5 py-2.5 rounded-xl shadow-xs transition-all duration-200">
          <Smartphone size={16} className="text-[#0f766e] shrink-0 animate-pulse" />
          <span>
            <strong>Install on iPhone:</strong> Tap <strong>Share</strong> icon below, then select{' '}
            <strong>&quot;Add to Home Screen&quot;</strong>.
          </span>
        </div>
      )}
    </div>
  )
}