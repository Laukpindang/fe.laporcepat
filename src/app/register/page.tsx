'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Controller, useForm } from 'react-hook-form'
import z from 'zod'
import { GovBrandLockup } from '@/components/gov-emblem'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'
import { kecamatan } from '@/const/kecamatan'

const registerSchema = z
	.object({
		nama: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter'),
		nik: z
			.string()
			.trim()
			.regex(/^\d{16}$/, 'NIK harus terdiri dari 16 digit angka'),
		ponsel: z
			.string()
			.trim()
			.min(10, 'Nomor ponsel aktif minimal 10 digit')
			.max(15, 'Nomor ponsel maksimal 15 digit'),
		email: z.email('Alamat email aktif tidak valid'),
		kecamatan: z.string().min(1, 'Pilih kecamatan domisili'),
		password: z.string().min(6, 'Kata sandi minimal 6 karakter'),
		confirmPassword: z.string().min(6, 'Ulangi kata sandi minimal 6 karakter'),
		agreeTerms: z
			.boolean()
			.refine(
				(val) => val === true,
				'Anda wajib menyetujui Syarat Layanan & Kebijakan Privasi'
			)
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: 'Konfirmasi kata sandi tidak cocok',
		path: ['confirmPassword']
	})

type TRegisterSchema = z.infer<typeof registerSchema>

const registerSteps = [
	{
		no: '01',
		title: 'Isi Data Kependudukan (NIK 16 Digit)'
	},
	{
		no: '02',
		title: 'Pilih Kecamatan Domisili (31 Kecamatan)'
	},
	{
		no: '03',
		title: 'Buat Pengaduan & Pantau Tiket SLA'
	}
]

export default function Register() {
	const router = useRouter()

	const { control, handleSubmit } = useForm<TRegisterSchema>({
		resolver: zodResolver(registerSchema),
		defaultValues: {
			nama: '',
			nik: '',
			ponsel: '',
			email: '',
			kecamatan: '',
			password: '',
			confirmPassword: '',
			agreeTerms: true
		}
	})

	const onSubmit = () => {
		localStorage.setItem('laporcepat-logged', 'logged')
		localStorage.setItem('laporcepat-role', 'masyarakat')
		window.dispatchEvent(new Event('laporcepat-auth'))
		router.replace('/profil')
	}

	return (
		<div className="grid min-h-dvh flex-1 lg:grid-cols-[0.88fr_1.12fr]">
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

					<h1 className="mt-10 text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
						Daftar Sekali, Laporkan Fasilitas Umum Kapan Saja.
					</h1>

					<ol className="mt-8 space-y-4">
						{registerSteps.map((step) => (
							<li key={step.no} className="flex items-center gap-3.5">
								<span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-gov-navy">
									{step.no}
								</span>
								<span className="text-sm font-medium text-slate-100">
									{step.title}
								</span>
							</li>
						))}
					</ol>

					<div className="mt-8 rounded-xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
						<div className="flex items-center gap-2 text-xs font-bold text-blue-200">
							<ShieldCheck className="size-4" aria-hidden="true" />
							<span>Keamanan Data UU PDP &amp; UU KIP</span>
						</div>
						<p className="mt-1.5 text-xs leading-relaxed text-slate-300">
							NIK dan nomor ponsel hanya dipakai untuk validasi warga Kab.
							Bandung dan tidak ditampilkan ke publik.
						</p>
					</div>
				</div>

				<p className="relative text-xs text-slate-400">
					Layanan Gratis Resmi · 31 Kecamatan Kab. Bandung
				</p>
			</aside>

			{/* Right Registration Form Card */}
			<section className="flex flex-col items-center justify-center bg-background px-4 py-10 sm:px-8">
				<div className="mb-6 lg:hidden">
					<Link href="/">
						<GovBrandLockup />
					</Link>
				</div>

				<div className="w-full max-w-xl rounded-2xl border border-border bg-card p-7 shadow-sm sm:p-8">
					<Link
						href="/"
						className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
					>
						<ArrowLeft className="size-3.5" aria-hidden="true" />
						Kembali ke Beranda
					</Link>

					<h2 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
						Pendaftaran Akun Warga
					</h2>
					<p className="mt-1.5 text-sm text-muted-foreground">
						Daftar gratis untuk menyampaikan dan memantau pengaduan fasilitas
						umum.
					</p>

					<form onSubmit={handleSubmit(onSubmit)} className="mt-6" noValidate>
						<FieldGroup>
							<Controller
								control={control}
								name="nama"
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor="nama">
											Nama Lengkap (Sesuai KTP) *
										</FieldLabel>
										<Input
											{...field}
											id="nama"
											placeholder="Tatang Sutarman"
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

							<div className="grid gap-4 sm:grid-cols-2">
								<Controller
									control={control}
									name="nik"
									render={({ field, fieldState }) => (
										<Field data-invalid={fieldState.invalid}>
											<FieldLabel htmlFor="nik">NIK (16 Digit) *</FieldLabel>
											<Input
												{...field}
												id="nik"
												inputMode="numeric"
												maxLength={16}
												placeholder="3204010101900001"
												className="h-10 bg-background font-mono"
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
									name="ponsel"
									render={({ field, fieldState }) => (
										<Field data-invalid={fieldState.invalid}>
											<FieldLabel htmlFor="ponsel">
												Nomor Ponsel Aktif *
											</FieldLabel>
											<Input
												{...field}
												id="ponsel"
												type="tel"
												placeholder="081234567890"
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
							</div>

							<div className="grid gap-4 sm:grid-cols-2">
								<Controller
									control={control}
									name="email"
									render={({ field, fieldState }) => (
										<Field data-invalid={fieldState.invalid}>
											<FieldLabel htmlFor="email">Email Aktif *</FieldLabel>
											<Input
												{...field}
												id="email"
												type="email"
												placeholder="tsut@gmail.com"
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
									name="kecamatan"
									render={({ field, fieldState }) => (
										<Field data-invalid={fieldState.invalid}>
											<FieldLabel htmlFor="kecamatan">
												Kecamatan Domisili *
											</FieldLabel>
											<Select
												value={field.value}
												onValueChange={(val) => field.onChange(val ?? '')}
											>
												<SelectTrigger
													id="kecamatan"
													className="h-10 w-full bg-background"
													aria-invalid={fieldState.invalid}
												>
													<SelectValue placeholder="Pilih kecamatan" />
												</SelectTrigger>
												<SelectContent>
													<SelectGroup>
														{kecamatan.map((item) => (
															<SelectItem key={item.value} value={item.label}>
																{item.label}
															</SelectItem>
														))}
													</SelectGroup>
												</SelectContent>
											</Select>
											{fieldState.error?.message && (
												<p className="text-xs font-medium text-destructive">
													{fieldState.error.message}
												</p>
											)}
										</Field>
									)}
								/>
							</div>

							<div className="grid gap-4 sm:grid-cols-2">
								<Controller
									control={control}
									name="password"
									render={({ field, fieldState }) => (
										<Field data-invalid={fieldState.invalid}>
											<FieldLabel htmlFor="password">
												Kata Sandi (Min. 6 Karakter) *
											</FieldLabel>
											<Input
												{...field}
												id="password"
												type="password"
												placeholder="Minimal 6 karakter"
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
									name="confirmPassword"
									render={({ field, fieldState }) => (
										<Field data-invalid={fieldState.invalid}>
											<FieldLabel htmlFor="confirmPassword">
												Ulangi Kata Sandi *
											</FieldLabel>
											<Input
												{...field}
												id="confirmPassword"
												type="password"
												placeholder="Ulangi kata sandi"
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
							</div>

							<Controller
								control={control}
								name="agreeTerms"
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<label
											htmlFor="agreeTerms"
											className="flex cursor-pointer items-start gap-2.5 text-xs text-muted-foreground"
										>
											<Checkbox
												id="agreeTerms"
												checked={field.value}
												onCheckedChange={(checked) =>
													field.onChange(Boolean(checked))
												}
												className="mt-0.5"
											/>
											<span>
												Saya menyetujui Syarat Layanan &amp; Kebijakan Privasi
												Pemerintah Kabupaten Bandung.
											</span>
										</label>
										{fieldState.error?.message && (
											<p className="text-xs font-medium text-destructive">
												{fieldState.error.message}
											</p>
										)}
									</Field>
								)}
							/>

							<Field>
								<Button type="submit" size="lg" className="h-10 w-full">
									Buat Akun Warga Resmi
									<ArrowRight className="size-4" aria-hidden="true" />
								</Button>
							</Field>
						</FieldGroup>
					</form>

					<FieldDescription className="mt-5 text-center text-xs">
						Sudah punya akun?{' '}
						<Link
							href="/login"
							className="font-semibold text-primary hover:underline"
						>
							Masuk sekarang
						</Link>
					</FieldDescription>
				</div>
			</section>
		</div>
	)
}
