import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const badgeVariants = cva(
	'group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!',
	{
		variants: {
			variant: {
				default: 'bg-primary text-primary-foreground [a]:hover:bg-primary/85',
				navy: 'bg-gov-navy text-white [a]:hover:bg-gov-navy-muted',
				tint: 'bg-gov-tint-blue text-gov-tint-blue-fg dark:bg-blue-950/70 dark:text-blue-200',
				secondary:
					'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 [a]:hover:bg-slate-200/80 dark:[a]:hover:bg-slate-700',
				destructive:
					'bg-gov-navy text-white dark:bg-slate-700 dark:text-slate-100 [a]:hover:bg-gov-navy-muted',
				outline:
					'border-border bg-card text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground',
				ghost:
					'hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50',
				link: 'text-primary underline-offset-4 hover:underline',
				warning:
					'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
				success:
					'bg-gov-tint-blue text-gov-tint-blue-fg dark:bg-blue-950/70 dark:text-blue-200',
				indigo:
					'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
				amber:
					'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
				gold: 'bg-white text-gov-navy dark:bg-slate-100 dark:text-gov-navy',
				info: 'bg-gov-tint-blue text-gov-tint-blue-fg dark:bg-blue-950/70 dark:text-blue-200'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

function Badge({
	className,
	variant = 'default',
	render,
	...props
}: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
	return useRender({
		defaultTagName: 'span',
		props: mergeProps<'span'>(
			{
				className: cn(badgeVariants({ variant }), className)
			},
			props
		),
		render,
		state: {
			slot: 'badge',
			variant
		}
	})
}

export { Badge, badgeVariants }
