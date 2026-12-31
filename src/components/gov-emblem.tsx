import { useId } from 'react'

export function GovShieldIcon({ className }: { className?: string }) {
	const gradientId = useId()

	return (
		<svg
			viewBox="0 0 64 64"
			fill="none"
			xmlns="http://www.w3.org/2000/svg"
			className={className}
			aria-hidden="true"
		>
			<title>Logo LaporCepat Pemerintah Kabupaten Bandung</title>
			<defs>
				<linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
					<stop offset="0%" stopColor="#0B2245" />
					<stop offset="100%" stopColor="#1D4ED8" />
				</linearGradient>
			</defs>
			<rect
				x="4"
				y="4"
				width="56"
				height="56"
				rx="15"
				fill={`url(#${gradientId})`}
				stroke="#3B82F6"
				strokeOpacity="0.55"
				strokeWidth="2"
			/>
			<path d="M16 16 H24.5 V39.5 H46 V48 H16 Z" fill="#FFFFFF" />
			<line
				x1="31.5"
				y1="32.5"
				x2="45"
				y2="19"
				stroke="#FACC15"
				strokeWidth="6.2"
				strokeLinecap="round"
			/>
			<path
				d="M35 18 H46 V29"
				fill="none"
				stroke="#FACC15"
				strokeWidth="6.2"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	)
}

export function GovBrandLockup({
	subtitle = 'PEMERINTAH KABUPATEN BANDUNG',
	tone = 'default',
	className = ''
}: {
	subtitle?: string
	tone?: 'default' | 'inverse'
	className?: string
}) {
	const isInverse = tone === 'inverse'

	return (
		<div className={`flex min-w-0 items-center gap-2 sm:gap-3 ${className}`}>
			<GovShieldIcon className="h-8 w-8 shrink-0 sm:h-10 sm:w-10" />
			<div className="flex min-w-0 flex-col gap-0.5">
				<span
					className={`text-base font-bold tracking-[0.04em] leading-tight sm:text-lg ${
						isInverse ? 'text-white' : 'text-foreground'
					}`}
				>
					LAPORCEPAT
				</span>
				<span
					className={`truncate text-[9px] font-semibold tracking-[0.06em] uppercase leading-tight sm:text-[10px] ${
						isInverse
							? 'text-blue-300'
							: 'text-gov-blue dark:text-blue-400'
					}`}
				>
					{subtitle}
				</span>
			</div>
		</div>
	)
}
