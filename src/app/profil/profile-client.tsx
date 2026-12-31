'use client'

import {
	ArrowLeft,
	ArrowRight,
	CheckCircle2,
	Info,
	LogOut,
	ShieldCheck
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type FormEvent, useEffect, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'
import { toast } from '@/components/ui/toast'
import { authClient } from '@/lib/auth-client'
import { createUpdateProfileSchema } from '@/schemas/profile.schema'
import { logout } from '@/server/auth'
import {
	type DistrictOption,
	type MyProfileData,
	updateMyProfile
} from '@/server/profile'

function getInitials(name: string) {
	return name
		.split(' ')
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0].toUpperCase())
		.join('')
}

interface ProfileClientProps {
	initialProfile: MyProfileData
	districts: DistrictOption[]
}

export function ProfileClient({
	initialProfile,
	districts
}: ProfileClientProps) {
	const router = useRouter()

	const [profile, setProfile] = useState<MyProfileData>(initialProfile)
	const [isEditing, setIsEditing] = useState(false)
	const [isSaving, setIsSaving] = useState(false)

	const [namaLengkap, setNamaLengkap] = useState(initialProfile.name)
	const [nomorPonsel, setNomorPonsel] = useState(initialProfile.phoneNumber)
	const [domisiliId, setDomisiliId] = useState(initialProfile.districtId)
	const [sandiBaru, setSandiBaru] = useState('')
	const [konfirmasiSandi, setKonfirmasiSandi] = useState('')
	const [isPassShowed, setIsPassShowed] = useState(false)
	const [formError, setFormError] = useState('')
	const [saveNotice, setSaveNotice] = useState('')

	const prefsKey = `laporcepat:profile-prefs:${profile.userId}`
	const [defaultAnonim, setDefaultAnonim] = useState(false)
	const [notifEmailWa, setNotifEmailWa] = useState(true)

	useEffect(() => {
		try {
			const stored = window.localStorage.getItem(prefsKey)
			if (!stored) return
			const parsed = JSON.parse(stored) as {
				defaultAnonim?: boolean
				notifEmailWa?: boolean
			}
			if (typeof parsed.defaultAnonim === 'boolean') {
				setDefaultAnonim(parsed.defaultAnonim)
			}
			if (typeof parsed.notifEmailWa === 'boolean') {
				setNotifEmailWa(parsed.notifEmailWa)
			}
		} catch {
			// Abaikan jika localStorage tidak tersedia
		}
	}, [prefsKey])

	const updatePref = (next: {
		defaultAnonim: boolean
		notifEmailWa: boolean
	}) => {
		setDefaultAnonim(next.defaultAnonim)
		setNotifEmailWa(next.notifEmailWa)
		try {
			window.localStorage.setItem(prefsKey, JSON.stringify(next))
		} catch {
			// Abaikan jika localStorage tidak tersedia
		}
	}

	const selectedDistrictName =
		districts.find((item) => item.id === domisiliId)?.name ?? ''

	const setMode = (edit: boolean) => {
		setFormError('')
		if (edit) {
			setNamaLengkap(profile.name)
			setNomorPonsel(profile.phoneNumber)
			setDomisiliId(profile.districtId || districts[0]?.id || '')
			setSandiBaru('')
			setKonfirmasiSandi('')
			setSaveNotice('')
		}
		setIsEditing(edit)
	}

	const handleLogout = async () => {
		const res = await logout()
		if (res.success) {
			window.dispatchEvent(new Event('laporcepat:session-updated'))
			router.push('/login')
		} else {
			toast.add({
				title: 'Gagal logout',
				description: res.error,
				type: 'error'
			})
		}
	}

	const handleSave = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault()
		setFormError('')

		const payload = {
			name: namaLengkap,
			phoneNumber: nomorPonsel,
			districtId: domisiliId,
			newPassword: sandiBaru,
			confirmPassword: konfirmasiSandi
		}

		const parsed = createUpdateProfileSchema(
			profile.hasReporterProfile
		).safeParse(payload)
		if (!parsed.success) {
			setFormError(
				parsed.error.issues[0]?.message ?? 'Data profil tidak valid.'
			)
			return
		}

		setIsSaving(true)
		try {
			const res = await updateMyProfile(parsed.data)
			if (!res.success) {
				setFormError(res.error)
				return
			}

			setProfile(res.data)
			setNamaLengkap(res.data.name)
			setNomorPonsel(res.data.phoneNumber)
			setDomisiliId(res.data.districtId)
			setSandiBaru('')
			setKonfirmasiSandi('')
			setSaveNotice('Perubahan data akun berhasil disimpan.')
			setIsEditing(false)

			await authClient.getSession({ fetchOptions: { cache: 'no-store' } })
			window.dispatchEvent(new Event('laporcepat:session-updated'))
			router.refresh()
		} finally {
			setIsSaving(false)
		}
	}

	return (
		<div className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-8 lg:px-20">
			{/* Breadcrumb & Header */}
			<nav
				aria-label="Breadcrumb"
				className="flex items-center gap-2 text-xs text-muted-foreground"
			>
				<Link href="/" className="hover:text-foreground">
					Beranda
				</Link>
				<span aria-hidden="true">/</span>
				{isEditing ? (
					<>
						<button
							type="button"
							onClick={() => setMode(false)}
							className="hover:text-foreground"
						>
							Profil Warga
						</button>
						<span aria-hidden="true">/</span>
						<span className="font-medium text-foreground">Ubah Data Diri</span>
					</>
				) : (
					<span className="font-medium text-foreground">Profil Warga</span>
				)}
			</nav>

			<div className="mt-3">
				<h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
					{isEditing
						? 'Ubah Data Diri & Keamanan Akun'
						: 'Profil & Data Akun Warga'}
				</h1>
				<p className="mt-1.5 text-sm text-muted-foreground">
					{isEditing
						? 'Perbarui informasi kontak, kecamatan domisili, atau kata sandi akun Anda.'
						: 'Kelola informasi kontak dan preferensi privasi pelaporan Anda.'}
				</p>
			</div>

			{/* 2-Column Layout */}
			<div className="mt-8 grid items-start gap-6 lg:grid-cols-[320px_1fr]">
				{/* Left Identity Card */}
				<aside className="rounded-2xl border border-border bg-card p-6 shadow-xs">
					<div className="flex items-center gap-3.5">
						<span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
							{getInitials(profile.name)}
						</span>
						<div className="min-w-0">
							<p className="truncate text-base font-bold text-foreground">
								{profile.name}
							</p>
							<p className="truncate text-xs text-muted-foreground">
								{profile.email}
							</p>
						</div>
					</div>

					<div className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-gov-tint-blue px-3 py-2 text-xs font-semibold text-gov-tint-blue-fg dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200">
						<ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
						<span>
							{profile.nik
								? `Warga Terverifikasi NIK · Kec. ${profile.districtName}`
								: `Akun Warga · Kec. ${profile.districtName}`}
						</span>
					</div>

					<div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
						<div className="rounded-xl border border-border bg-muted/40 p-3.5">
							<p className="text-xl font-bold text-foreground">
								{profile.totalLaporan}
							</p>
							<p className="mt-0.5 text-[11px] text-muted-foreground">
								Total Laporan
							</p>
						</div>
						<div className="rounded-xl border border-border bg-muted/40 p-3.5">
							<p className="text-xl font-bold text-primary">
								{profile.selesaiSla}
							</p>
							<p className="mt-0.5 text-[11px] text-muted-foreground">
								Selesai SLA
							</p>
						</div>
					</div>

					<div className="mt-5 flex flex-col gap-2.5">
						{isEditing ? (
							<Button
								type="button"
								variant="outline"
								className="w-full"
								onClick={() => setMode(false)}
							>
								<ArrowLeft className="size-4" aria-hidden="true" />
								Kembali ke Ringkasan Profil
							</Button>
						) : (
							<>
								<Link
									href="/pengaduan/baru"
									className={buttonVariants({
										className: 'w-full justify-center'
									})}
								>
									Buat Pengaduan Baru
									<ArrowRight className="size-4" aria-hidden="true" />
								</Link>
								<Link
									href="/pengaduan"
									className={buttonVariants({
										variant: 'outline',
										className: 'w-full justify-center'
									})}
								>
									Lihat Pengaduan Saya
								</Link>
							</>
						)}
					</div>
				</aside>

				{/* Right Column */}
				{!isEditing ? (
					<div className="space-y-6">
						{saveNotice && (
							<output className="flex w-full items-center gap-2.5 rounded-xl border border-blue-200 bg-gov-tint-blue px-4 py-3 text-xs font-semibold text-gov-tint-blue-fg dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200">
								<CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
								<span>{saveNotice}</span>
							</output>
						)}

						{/* Detail Data Kependudukan & Kontak */}
						<section className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7">
							<div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
								<h2 className="text-base font-bold text-foreground">
									Detail Data Kependudukan &amp; Kontak
								</h2>
								<Button type="button" size="sm" onClick={() => setMode(true)}>
									Ubah Data
								</Button>
							</div>

							<dl className="mt-5 grid gap-5 sm:grid-cols-2">
								<div>
									<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
										NAMA LENGKAP
									</dt>
									<dd className="mt-1 text-sm font-semibold text-foreground">
										{profile.name}
									</dd>
								</div>
								<div>
									<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
										NOMOR INDUK KEPENDUDUKAN (NIK)
									</dt>
									<dd className="mt-1 font-mono text-sm font-semibold text-foreground">
										{profile.nik ? `${profile.nik} (Terverifikasi)` : '-'}
									</dd>
								</div>
								<div>
									<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
										EMAIL TERDAFTAR
									</dt>
									<dd className="mt-1 text-sm font-semibold text-foreground">
										{profile.email}
									</dd>
								</div>
								<div>
									<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
										NOMOR PONSEL AKTIF
									</dt>
									<dd className="mt-1 text-sm font-semibold text-foreground">
										{profile.phoneNumber || '-'}
									</dd>
								</div>
								<div>
									<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
										KECAMATAN DOMISILI
									</dt>
									<dd className="mt-1 text-sm font-semibold text-foreground">
										{profile.hasReporterProfile
											? `${profile.districtName}, Kabupaten Bandung`
											: '-'}
									</dd>
								</div>
								<div>
									<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
										PERAN AKUN
									</dt>
									<dd className="mt-1 text-sm font-semibold text-foreground">
										Masyarakat / Pelapor Resmi
									</dd>
								</div>
							</dl>
						</section>

						{/* Preferensi Privasi & Notifikasi */}
						<section className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7">
							<h2 className="text-base font-bold text-foreground">
								Preferensi Privasi &amp; Notifikasi
							</h2>

							<div className="mt-5 space-y-4">
								<div className="flex items-center justify-between gap-4">
									<span className="text-xs font-medium text-foreground sm:text-sm">
										Gunakan Mode Anonim secara default saat membuat pengaduan
										baru
									</span>
									<button
										type="button"
										role="switch"
										aria-checked={defaultAnonim}
										aria-label="Gunakan Mode Anonim secara default"
										onClick={() =>
											updatePref({
												defaultAnonim: !defaultAnonim,
												notifEmailWa
											})
										}
										className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
											defaultAnonim ? 'bg-primary' : 'bg-muted-foreground/30'
										}`}
									>
										<span
											className={`inline-block size-4 rounded-full bg-white shadow-xs transition-transform ${
												defaultAnonim ? 'translate-x-6' : 'translate-x-1'
											}`}
										/>
									</button>
								</div>

								<div className="flex items-center justify-between gap-4">
									<span className="text-xs font-medium text-foreground sm:text-sm">
										Terima notifikasi perubahan status &amp; tanggapan OPD via
										Email &amp; WhatsApp
									</span>
									<button
										type="button"
										role="switch"
										aria-checked={notifEmailWa}
										aria-label="Terima notifikasi perubahan status"
										onClick={() =>
											updatePref({
												defaultAnonim,
												notifEmailWa: !notifEmailWa
											})
										}
										className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
											notifEmailWa ? 'bg-primary' : 'bg-muted-foreground/30'
										}`}
									>
										<span
											className={`inline-block size-4 rounded-full bg-white shadow-xs transition-transform ${
												notifEmailWa ? 'translate-x-6' : 'translate-x-1'
											}`}
										/>
									</button>
								</div>
							</div>

							<div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
								<p className="text-xs text-muted-foreground">
									{profile.lastLoginWib
										? `Sesi aktif · Terakhir masuk: ${profile.lastLoginWib}`
										: 'Sesi aktif'}
								</p>
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={handleLogout}
								>
									<LogOut className="size-3.5" aria-hidden="true" />
									Keluar dari Akun
								</Button>
							</div>
						</section>
					</div>
				) : (
					<div className="space-y-5">
						<div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
							<Info
								className="mt-0.5 size-4 shrink-0 text-primary"
								aria-hidden="true"
							/>
							<p>
								Info Kependudukan: NIK dan Email terikat pada verifikasi akun
								warga sehingga tidak dapat diubah mandiri.
							</p>
						</div>

						<section className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7">
							<form onSubmit={handleSave} className="space-y-6" noValidate>
								<div>
									<h2 className="text-base font-bold text-foreground">
										Ubah Data Diri &amp; Kontak
									</h2>
									<FieldGroup className="mt-4">
										<div className="grid gap-4 sm:grid-cols-2">
											<Field>
												<FieldLabel htmlFor="nama">Nama Lengkap *</FieldLabel>
												<Input
													id="nama"
													value={namaLengkap}
													onChange={(e) => setNamaLengkap(e.target.value)}
													className="h-10 bg-background"
													required
												/>
											</Field>
											<Field>
												<FieldLabel htmlFor="ponsel">
													{profile.hasReporterProfile
														? 'Nomor Ponsel *'
														: 'Nomor Ponsel (Terkunci)'}
												</FieldLabel>
												<Input
													id="ponsel"
													type="tel"
													value={nomorPonsel}
													onChange={(e) => setNomorPonsel(e.target.value)}
													disabled={!profile.hasReporterProfile}
													placeholder={
														profile.hasReporterProfile
															? '081234567890'
															: 'Belum terverifikasi NIK'
													}
													className="h-10 bg-background"
													required={profile.hasReporterProfile}
												/>
											</Field>
										</div>

										<div className="grid gap-4 sm:grid-cols-2">
											<Field>
												<FieldLabel htmlFor="nik">NIK (Terkunci)</FieldLabel>
												<Input
													id="nik"
													value={profile.nik ?? '-'}
													disabled
													className="h-10 font-mono"
												/>
											</Field>
											<Field>
												<FieldLabel htmlFor="kecamatan">
													{profile.hasReporterProfile
														? 'Kecamatan Domisili *'
														: 'Kecamatan Domisili (Terkunci)'}
												</FieldLabel>
												<Select
													value={domisiliId}
													disabled={!profile.hasReporterProfile}
													onValueChange={(val) => {
														if (val) setDomisiliId(val)
													}}
												>
													<SelectTrigger
														id="kecamatan"
														className="h-10 w-full bg-background"
													>
														<SelectValue placeholder="Pilih kecamatan">
															{profile.hasReporterProfile
																? selectedDistrictName || 'Pilih kecamatan'
																: 'Belum terverifikasi NIK'}
														</SelectValue>
													</SelectTrigger>
													<SelectContent>
														<SelectGroup>
															{districts.map((item) => (
																<SelectItem key={item.id} value={item.id}>
																	{item.name}
																</SelectItem>
															))}
														</SelectGroup>
													</SelectContent>
												</Select>
											</Field>
										</div>

										<Field>
											<FieldLabel htmlFor="email">Email (Terkunci)</FieldLabel>
											<Input
												id="email"
												type="email"
												value={profile.email}
												disabled
												className="h-10"
											/>
										</Field>
									</FieldGroup>
								</div>

								<div className="border-t border-border pt-6">
									<h3 className="text-sm font-bold text-foreground">
										Ubah Kata Sandi (Opsional)
									</h3>
									<div className="mt-4 grid gap-4 sm:grid-cols-2">
										<Field>
											<FieldLabel htmlFor="sandiBaru">
												Kata Sandi Baru
											</FieldLabel>
											<Input
												id="sandiBaru"
												type={isPassShowed ? 'text' : 'password'}
												value={sandiBaru}
												onChange={(e) => setSandiBaru(e.target.value)}
												placeholder="Minimal 8 karakter"
												className="h-10 bg-background"
											/>
										</Field>
										<Field>
											<FieldLabel htmlFor="konfirmasiSandi">
												Konfirmasi Kata Sandi Baru
											</FieldLabel>
											<Input
												id="konfirmasiSandi"
												type={isPassShowed ? 'text' : 'password'}
												value={konfirmasiSandi}
												onChange={(e) => setKonfirmasiSandi(e.target.value)}
												placeholder="Ulangi kata sandi baru"
												className="h-10 bg-background"
											/>
										</Field>
									</div>

									<label
										htmlFor="show-password"
										className="mt-4 inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"
									>
										<Checkbox
											id="show-password"
											checked={isPassShowed}
											onCheckedChange={(checked) =>
												setIsPassShowed(Boolean(checked))
											}
										/>
										<span>Tampilkan kata sandi</span>
									</label>
								</div>

								{formError && (
									<p
										role="alert"
										className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive"
									>
										{formError}
									</p>
								)}

								<div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
									<Button
										type="button"
										variant="outline"
										disabled={isSaving}
										onClick={() => setMode(false)}
									>
										Batal
									</Button>
									<Button type="submit" disabled={isSaving}>
										{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
										<ArrowRight className="size-4" aria-hidden="true" />
									</Button>
								</div>
							</form>
						</section>
					</div>
				)}
			</div>
		</div>
	)
}
