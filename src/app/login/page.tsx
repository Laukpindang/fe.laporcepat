'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import {
	ArrowLeft,
	ArrowRight,
	Clock,
	Eye,
	EyeOff,
	Info,
	LockKeyhole,
	ShieldCheck
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import z from 'zod'
import { GovBrandLockup } from '@/components/gov-emblem'
import { Button } from '@/components/ui/button'
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'

const loginSchema = z.object({
	email: z
		.string()
		.trim()
		.min(1, 'Email atau NIK wajib diisi')
		.refine(
			(val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) || /^\d{16}$/.test(val),
			'Masukkan alamat email yang valid atau NIK 16 digit'
		),
	password: z.string().min(6, 'Sandi harus memiliki minimal 6 karakter')
})

type TLoginSchema = z.infer<typeof loginSchema>

const trustFeatures = [
	{
		title: 'Terverifikasi NIK',
		desc: 'Data kependudukan dilindungi & tidak dipublikasikan.',
		icon: ShieldCheck
	},
	{
		title: 'Progres Real-Time & SLA',
		desc: 'Diterima → Diverifikasi → Diproses → Selesai.',
		icon: Clock
	},
	{
		title: 'Mode Anonim & Rahasia',
		desc: 'Laporkan dengan aman sesuai standar keamanan informasi.',
		icon: LockKeyhole
	}
]

export default function Login() {
	const router = useRouter()
	const [showPassword, setShowPassword] = useState(false)
	const [forgotInfo, setForgotInfo] = useState(false)

	const { control, handleSubmit } = useForm<TLoginSchema>({
		resolver: zodResolver(loginSchema),
		defaultValues: {
			email: '',
			password: ''
		}
	})

	const onSubmit = (data: TLoginSchema) => {
		localStorage.setItem('laporcepat-logged', 'logged')

		if (data.email === 'admin@laporcepat.com' && data.password === 'admin123') {
			localStorage.setItem('laporcepat-role', 'admin')
			window.dispatchEvent(new Event('laporcepat-auth'))
			router.replace('/admin')
			return
		}

		if (
			data.email === 'petugas@laporcepat.com' &&
			data.password === 'petugas123'
		) {
			localStorage.setItem('laporcepat-role', 'petugas')
			window.dispatchEvent(new Event('laporcepat-auth'))
			router.replace('/petugas')
			return
		}

		localStorage.setItem('laporcepat-role', 'masyarakat')
		window.dispatchEvent(new Event('laporcepat-auth'))
		router.replace('/profil')
	}

	return (
		<div className="grid flex-1 lg:grid-cols-[0.95fr_1.05fr]">
			{/* Left Institutional Panel */}
			<aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B2245] via-[#0F2C59] to-[#0B2245] p-10 text-white lg:flex xl:p-14">
				<div
					aria-hidden="true"
					className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl"
				/>

				<div className="relative">
					<Link href="/" className="inline-block">
						<GovBrandLockup tone="inverse" />
					</Link>

					<div className="mt-10">
						<span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-blue-100">
							<span
								aria-hidden="true"
								className="size-1.5 rounded-full bg-emerald-400"
							/>
							Portal Resmi Terintegrasi SP4N-LAPOR!
						</span>

						<h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
							Satu Akun Warga untuk Seluruh Pengaduan Fasilitas Umum.
						</h1>

						<p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
							Pantau status laporan secara transparan, terima tanggapan resmi
							OPD, dan pastikan penanganan sesuai SLA.
						</p>
					</div>

					<div className="mt-8 space-y-3">
						{trustFeatures.map((item) => {
							const Icon = item.icon
							return (
								<div
									key={item.title}
									className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm"
								>
									<div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-gov-gold">
										<Icon className="size-4" aria-hidden="true" />
									</div>
									<div>
										<h2 className="text-sm font-semibold text-white">
											{item.title}
										</h2>
										<p className="mt-0.5 text-xs text-slate-300">{item.desc}</p>
									</div>
								</div>
							)
						})}
					</div>
				</div>

				<p className="relative text-xs text-slate-400">
					Dikelola oleh Diskominfo Kabupaten Bandung · BSrE BSSN
				</p>
			</aside>

			{/* Right Login Card */}
			<section className="flex flex-col items-center justify-center bg-background px-4 py-10 sm:px-8">
				<div className="mb-6 lg:hidden">
					<Link href="/">
						<GovBrandLockup />
					</Link>
				</div>

				<div className="w-full max-w-md rounded-2xl border border-border bg-card p-7 shadow-sm sm:p-8">
					<Link
						href="/"
						className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
					>
						<ArrowLeft className="size-3.5" aria-hidden="true" />
						Kembali ke Beranda
					</Link>

					<h2 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
						Masuk ke Akun LaporCepat
					</h2>
					<p className="mt-1.5 text-sm text-muted-foreground">
						Gunakan Email atau NIK terdaftar untuk membuat dan memantau
						pengaduan.
					</p>

					<form onSubmit={handleSubmit(onSubmit)} className="mt-6" noValidate>
						<FieldGroup>
							<Controller
								control={control}
								name="email"
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor="email">Email atau NIK</FieldLabel>
										<Input
											{...field}
											id="email"
											placeholder="tsut@gmail.com atau 3204xxxxxxxxxxxx"
											className="h-10 bg-background"
											aria-invalid={fieldState.invalid}
											required
										/>
										{fieldState.error?.message && (
											<p className="text-xs font-medium text-destructive">
												{fieldState.error.message}
											</p>
										)}
									</Field>
								)}
							/>

							<Controller
								control={control}
								name="password"
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<div className="flex items-center justify-between">
											<FieldLabel htmlFor="password">Kata Sandi</FieldLabel>
											<button
												type="button"
												onClick={() => setForgotInfo((prev) => !prev)}
												className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
											>
												Lupa sandi?
											</button>
										</div>
										<div className="relative">
											<Input
												{...field}
												id="password"
												type={showPassword ? 'text' : 'password'}
												placeholder="Masukkan kata sandi"
												className="h-10 bg-background pr-10"
												aria-invalid={fieldState.invalid}
												required
											/>
											<button
												type="button"
												onClick={() => setShowPassword((prev) => !prev)}
												aria-label={
													showPassword
														? 'Sembunyikan kata sandi'
														: 'Tampilkan kata sandi'
												}
												className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
											>
												{showPassword ? (
													<EyeOff className="size-4" aria-hidden="true" />
												) : (
													<Eye className="size-4" aria-hidden="true" />
												)}
											</button>
										</div>
										{fieldState.error?.message && (
											<p className="text-xs font-medium text-destructive">
												{fieldState.error.message}
											</p>
										)}
									</Field>
								)}
							/>

							{forgotInfo && (
								<p className="rounded-lg border border-border bg-muted/60 px-3.5 py-2.5 text-xs text-muted-foreground">
									Hubungi helpdesk Diskominfo Kab. Bandung di{' '}
									<span className="font-semibold text-foreground">
										laporcepat@bandungkab.go.id
									</span>{' '}
									atau (022) 5891183 untuk reset kata sandi akun terverifikasi.
								</p>
							)}

							<Field>
								<Button type="submit" size="lg" className="h-10 w-full">
									Masuk ke Portal
									<ArrowRight className="size-4" aria-hidden="true" />
								</Button>
							</Field>
						</FieldGroup>
					</form>

					<div className="mt-5 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
						<Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
						<p>
							Petugas Verifikator &amp; Admin OPD masuk menggunakan akun resmi
							instansi Kabupaten Bandung.
						</p>
					</div>

					<FieldDescription className="mt-5 text-center text-xs">
						Belum punya akun warga?{' '}
						<Link
							href="/register"
							className="font-semibold text-primary hover:underline"
						>
							Daftar gratis sekarang
						</Link>
					</FieldDescription>
				</div>
			</section>
		</div>
	)
}
