import { cn } from '@/shared/lib/utils'

/**
 * Three dots that bounce one after the other, like a chat app does while someone is writing. Purely decorative: the
 * text beside it says what is going on. A person who asks their system for less motion sees still dots.
 */
export function TypingDots({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" data-testid="typing-dots" className={cn('inline-flex items-center gap-1', className)}>
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className="size-1.5 animate-bounce rounded-full bg-muted-foreground motion-reduce:animate-none"
          style={{ animationDelay: `${dot * 150}ms` }}
        />
      ))}
    </span>
  )
}
