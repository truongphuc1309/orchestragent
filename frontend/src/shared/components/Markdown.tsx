import type { ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'
import { cn } from '@/shared/lib/utils'

/** Opens outside the app and tells the other page nothing about this one. */
function SafeLink({ href, children }: { href?: string; children?: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
}

/**
 * The elements of rendered markdown, styled with tokens only. Headings are rendered one level lower than they are
 * written (a page already has its own h1 and h2), and images become links: text written by an agent must not make
 * the browser fetch a picture from any address it names.
 */
const COMPONENTS: Components = {
  a: ({ href, children }) => <SafeLink href={href}>{children}</SafeLink>,
  img: ({ src, alt }) =>
    typeof src === 'string' && src !== '' ? <SafeLink href={src}>{alt !== undefined && alt !== '' ? alt : src}</SafeLink> : null,
  h1: ({ children }) => <h3 className="m-0 text-base font-semibold">{children}</h3>,
  h2: ({ children }) => <h3 className="m-0 text-base font-semibold">{children}</h3>,
  h3: ({ children }) => <h4 className="m-0 text-sm font-semibold">{children}</h4>,
  h4: ({ children }) => <h5 className="m-0 text-sm font-semibold">{children}</h5>,
  h5: ({ children }) => <h5 className="m-0 text-sm font-semibold">{children}</h5>,
  h6: ({ children }) => <h5 className="m-0 text-sm font-semibold text-muted-foreground">{children}</h5>,
  p: ({ children }) => <p className="m-0">{children}</p>,
  ul: ({ className, children }) => (
    <ul
      className={cn(
        'm-0 flex list-disc flex-col gap-1 pl-5',
        // GitHub-style task lists show their own checkboxes.
        className?.includes('contains-task-list') && 'list-none pl-0',
      )}
    >
      {children}
    </ul>
  ),
  ol: ({ children }) => <ol className="m-0 flex list-decimal flex-col gap-1 pl-5">{children}</ol>,
  li: ({ children }) => <li className="[&_input]:mr-1.5 [&>ol]:mt-1 [&>ul]:mt-1">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="m-0 flex flex-col gap-2 border-l-2 pl-3 text-muted-foreground">{children}</blockquote>
  ),
  hr: () => <hr className="my-1 border-border" />,
  pre: ({ children }) => (
    <pre className="m-0 overflow-x-auto rounded-md border bg-muted p-2 text-xs [&>code]:rounded-none [&>code]:bg-transparent [&>code]:p-0">
      {children}
    </pre>
  ),
  code: ({ children, className }) => <code className={cn('rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]', className)}>{children}</code>,
  table: ({ children }) => (
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse text-left">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border bg-muted px-2 py-1 font-semibold">{children}</th>,
  td: ({ children }) => <td className="border px-2 py-1">{children}</td>,
}

/**
 * Renders markdown (GitHub flavour: tables, task lists, strikethrough; a single line break stays a line break, as
 * it did before text was markdown). Raw HTML in the text is shown as text, never run, and only safe link addresses
 * (http, https, mailto and relative ones) are kept.
 */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-2 break-words', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} components={COMPONENTS}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
