import type { StatusColor } from './schemas'

/**
 * What each status colour looks like. All of them are tokens of index.css (the lozenge pairs), so the colours
 * follow the theme. {@code lozenge} is the label (soft background, darker text), {@code dot} a solid mark of the
 * same tone for menus and the colour picker. The class names are written out in full so Tailwind finds them.
 * Purple is the "discovery" tone that agents use too; it is still one of the choices.
 */
export const STATUS_PALETTE: Record<StatusColor, { label: string; lozenge: string; dot: string }> = {
  gray: {
    label: 'Gray',
    lozenge: 'bg-lozenge-neutral text-lozenge-neutral-foreground',
    dot: 'bg-lozenge-neutral-foreground',
  },
  blue: { label: 'Blue', lozenge: 'bg-lozenge-info text-lozenge-info-foreground', dot: 'bg-lozenge-info-foreground' },
  green: {
    label: 'Green',
    lozenge: 'bg-lozenge-success text-lozenge-success-foreground',
    dot: 'bg-lozenge-success-foreground',
  },
  yellow: {
    label: 'Yellow',
    lozenge: 'bg-lozenge-warning text-lozenge-warning-foreground',
    dot: 'bg-lozenge-warning-foreground',
  },
  orange: {
    label: 'Orange',
    lozenge: 'bg-lozenge-orange text-lozenge-orange-foreground',
    dot: 'bg-lozenge-orange-foreground',
  },
  red: { label: 'Red', lozenge: 'bg-lozenge-danger text-lozenge-danger-foreground', dot: 'bg-lozenge-danger-foreground' },
  purple: {
    label: 'Purple',
    lozenge: 'bg-lozenge-discovery text-lozenge-discovery-foreground',
    dot: 'bg-lozenge-discovery-foreground',
  },
  teal: { label: 'Teal', lozenge: 'bg-lozenge-teal text-lozenge-teal-foreground', dot: 'bg-lozenge-teal-foreground' },
  pink: { label: 'Pink', lozenge: 'bg-lozenge-pink text-lozenge-pink-foreground', dot: 'bg-lozenge-pink-foreground' },
}
