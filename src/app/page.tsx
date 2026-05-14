'use client'

import { AppShell } from '@/components/nexus/app-shell'
import { CallProvider } from '@/context/call-context'

export default function Home() {
  return (
    <CallProvider>
      <AppShell />
    </CallProvider>
  )
}
