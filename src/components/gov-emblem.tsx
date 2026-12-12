export function GovShieldIcon({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 44 46"
			fill="none"
			xmlns="http://www.w3.org/2000/svg"
			className={className}
			aria-hidden="true"
		>
			<title>Lambang Pemerintah Kabupaten Bandung</title>
			<path
				d="M22 2.5L39 8.5V22.2C39 32.8 31.6 40.3 22 43.5C12.4 40.3 5 32.8 5 22.2V8.5L22 2.5Z"
				fill="#1D4ED8"
				stroke="#EAB308"
				strokeWidth="2.2"
				strokeLinejoin="round"
			/>
			<path
				d="M9.5 29.5L16.8 18.8L22.2 25.2L27.4 17.5L34.5 29.5C31.7 34.4 27.3 37.8 22 39.6C16.7 37.8 12.3 34.4 9.5 29.5Z"
				fill="#16A34A"
			/>
			<circle cx="22" cy="11.5" r="3" fill="#FACC15" />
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
