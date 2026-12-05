import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/shared/lib/cn'

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-bold transition-colors disabled:pointer-events-none disabled:opacity-50 aria-disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-ink hover:bg-primary-light active:bg-primary-dark',
        outline: 'border border-primary text-accent font-medium hover:bg-primary/10',
        subtle: 'border border-border text-foreground font-medium hover:border-primary hover:text-accent',
        ghost: 'text-foreground font-medium hover:text-accent',
        link: 'text-accent font-medium underline-offset-4 hover:underline',
        danger: 'border border-danger text-danger font-medium hover:bg-danger/10',
      },
      size: {
        sm: 'h-8 rounded-sm px-3 text-sm',
        md: 'h-10 rounded-md px-5 text-sm',
        lg: 'h-12 rounded-md px-6 text-md',
        icon: 'size-10 rounded-md',
        pill: 'h-14 rounded-full px-8 text-md',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean }

export function Button({ className, variant, size, asChild, loading, disabled, children, ...props }: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className)
  // asChild: as classes vão para o filho único (ex.: <Link>) — o Slot exige exatamente um elemento filho
  if (asChild) return <Slot.Root className={classes} {...props}>{children}</Slot.Root>
  return (
    <button className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />}
      {children}
    </button>
  )
}
