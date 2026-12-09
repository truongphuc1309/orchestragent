import { cn } from '@/shared/lib/utils'

/** Three bouncing violet dots, like a chat "typing" indicator. Still when the user asks for reduced motion. */
export function TypingDots({ label = 'Working', className }: { label?: string; className?: string }) {
  return (
    <span role="img" aria-label={label} className={cn('inline-flex h-4 items-center gap-[3px]', className)}>
      {[0, 150, 300].map((delay) => (
        <i
          key={delay}
          className="size-[5px] animate-typing rounded-full bg-agent motion-reduce:animate-none"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  )
}
