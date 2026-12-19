import { CircleCheck, Info, Loader2, OctagonX, TriangleAlert } from 'lucide-react'
import type * as React from 'react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

/**
 * Toasts: popover surface, overlay shadow, coloured icon. The theme comes from the app's theme provider (passed in by
 * `app/`), so this file stays free of app imports.
 */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-5 text-success" />,
        info: <Info className="size-5 text-info" />,
        warning: <TriangleAlert className="size-5 text-warning" />,
        error: <OctagonX className="size-5 text-danger" />,
        loading: <Loader2 className="size-5 animate-spin motion-reduce:animate-none" />,
      }}
      toastOptions={{ classNames: { toast: 'shadow-overlay! font-sans!' } }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': '4px',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
