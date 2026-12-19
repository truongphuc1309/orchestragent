import type * as React from 'react'
import { cn } from '@/shared/lib/utils'
import { Logo } from './Logo'

const WIDTHS = { sm: 'max-w-[400px]', md: 'max-w-[480px]' } as const

/**
 * A centred card on the muted background with the logo on top: sign-in (400 px) and device approval (480 px),
 * as on canvas page 6.
 */
export function CardPage({
  width = 'sm',
  className,
  children,
}: {
  width?: keyof typeof WIDTHS
  className?: string
  children: React.ReactNode
}) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted px-4 py-14">
      <div
        data-slot="card-page"
        className={cn('flex w-full flex-col gap-4 rounded-md border bg-card p-6 shadow-raised', WIDTHS[width], className)}
      >
        <div className="flex justify-center">
          <Logo />
        </div>
        {children}
      </div>
    </main>
  )
}
