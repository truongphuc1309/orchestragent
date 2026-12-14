import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/shared/ui/button'

/** A shell command in monospace with a copy button ("orchestragent login"). */
export function CommandLine({ command }: { command: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command)
      setCopied(true)
    } catch {
      toast.error('Could not copy. Select the command and copy it by hand.')
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-sm border bg-muted py-1 pr-1 pl-3">
      <code className="min-w-0 flex-1 truncate font-mono text-sm">{command}</code>
      <Button
        variant="subtle"
        size="icon-sm"
        aria-label={copied ? `Copied: ${command}` : `Copy ${command}`}
        title={copied ? 'Copied' : 'Copy command'}
        onClick={copy}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </Button>
    </div>
  )
}
