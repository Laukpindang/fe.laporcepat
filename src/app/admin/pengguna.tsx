'use client'

import { CheckCircle2, Info, PlusIcon, Search } from 'lucide-react'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from '@/components/ui/dialog'
import { Field, FieldGroup } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '@/components/ui/table'
import type { User } from '@/const/accounts'
import {
	getAdminUsers,
	setAdminUserActive,
	updateAdminUserRole
} from '@/server/admin'
import { registerStaff } from '@/server/auth'

const peranList = ['Masyarakat', 'Petugas', 'Admin'] as const

const roleDescriptions: Record<string, { title: string; desc: string }> = {
	Masyarakat: {
		title: 'Hak Akses Peran Masyarakat',
		desc: 'Dapat membuat pengaduan baru, mengunggah foto bukti, melacak status tiket, dan memperbarui profil warga.'
	},
	Petugas: {
		title: 'Hak Akses Peran Petugas & Keamanan Undangan',
		desc: 'Dapat memverifikasi pengaduan, mendisposisikan tiket ke OPD, dan memantau SLA. Tautan aktivasi berlaku 24 jam & tercatat di Log Audit Admin.'
	},
	Admin: {
		title: 'Hak Akses Peran Admin Sistem',
		desc: 'Memiliki akses penuh ke dashboard eksekutif, analitik wilayah, dan pengelolaan seluruh akun & peran pengguna.'
	}
}

function getInitials(name: string) {
	return name
		.split(' ')
		.filter(Boolean)
		.slice(0, 2)
		.map((k) => k[0].toUpperCase())
		.join('')
}

export default function AdminPengguna() {
	const [users, setUsers] = useState<User[]>([])
	const [currentUserId, setCurrentUserId] = useState<string | null>(null)
	const [memuat, setMemuat] = useState(true)
	const [cari, setCari] = useState('')
	const [peran, setPeran] = useState('Semua peran')
	const [status, setStatus] = useState('Semua status')
	const [page, setPage] = useState(1)
	const [modal, setModal] = useState(false)
	const [pesan, setPesan] = useState('')

	const [newNama, setNewNama] = useState('')
	const [newEmail, setNewEmail] = useState('')
	const [newPeran, setNewPeran] = useState('Petugas')
	const [newPassword, setNewPassword] = useState('')

	const itemsPerPage = 6

	useEffect(() => {
		let active = true
		getAdminUsers().then((result) => {
			if (!active) return
			if (result.success) {
				setCurrentUserId(result.currentUserId)
				setUsers(result.data)
			} else {
				setPesan(result.error)
			}
			setMemuat(false)
		})
		return () => {
			active = false
		}
	}, [])

	function info(teks: string) {
		setPesan(teks)
	}

	const tampil = useMemo(
		() =>
			users.filter(
				(u) =>
					(peran === 'Semua peran' || u.peran === peran) &&
					(status === 'Semua status' || (status === 'Aktif') === u.aktif) &&
					`${u.nama} ${u.email}`.toLowerCase().includes(cari.toLowerCase())
			),
		[users, cari, peran, status]
	)

	const totalPages = Math.max(1, Math.ceil(tampil.length / itemsPerPage))
	const safePage = Math.min(page, totalPages)
	const startIndex = (safePage - 1) * itemsPerPage
	const endIndex = Math.min(startIndex + itemsPerPage, tampil.length)
	const activeUsers = tampil.slice(startIndex, endIndex)
	const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1)

	const hitungPeran = (p: string) => users.filter((u) => u.peran === p)

	async function ubahPeran(id: string | number, baru: string) {
		if (currentUserId && String(id) === currentUserId) {
			info(
				'Anda tidak dapat mengubah peran akun administrator yang sedang digunakan.'
			)
			return
		}
		const role =
			baru === 'Admin' ? 'ADMIN' : baru === 'Petugas' ? 'OPD' : 'PELAPOR'
		const result = await updateAdminUserRole({ id: String(id), role })
		if (!result.success) {
			info(result.error)
			return
		}
		setUsers((us) => us.map((u) => (u.id === id ? { ...u, peran: baru } : u)))
		const target = users.find((u) => u.id === id)
		if (target) {
			info(`Peran akun ${target.nama} diperbarui menjadi ${baru}.`)
		}
	}

	async function toggleAktif(u: User) {
		if (currentUserId && String(u.id) === currentUserId) {
			info(
				'Anda tidak dapat mengubah status akun administrator yang sedang digunakan.'
			)
			return
		}
		const result = await setAdminUserActive({
			id: String(u.id),
			isActive: !u.aktif
		})
		if (!result.success) {
			info(result.error)
			return
		}
		setUsers((us) =>
			us.map((x) => (x.id === u.id ? { ...x, aktif: !x.aktif } : x))
		)
		info(
			`Status akun ${u.nama} (${u.email}) berhasil diperbarui menjadi ${u.aktif ? 'Nonaktif' : 'Aktif'}.`
		)
	}

	async function tambah(e: FormEvent<HTMLFormElement>) {
		e.preventDefault()
		if (!newNama.trim() || !newEmail.trim() || newPassword.length < 8) return

		const role: 'ADMIN' | 'OPD' = newPeran === 'Admin' ? 'ADMIN' : 'OPD'
		const result = await registerStaff({
			name: newNama.trim(),
			email: newEmail.trim(),
			password: newPassword,
			role
		})
		if (!result.success) {
			info(result.error)
			return
		}

		const baru: User = {
			id: result.data.id,
			nama: result.data.name,
			email: result.data.email,
			peran: result.data.role === 'ADMIN' ? 'Admin' : 'Petugas',
			aktif: true,
			bergabung: 'Hari ini'
		}
		setUsers((us) => [baru, ...us])
		setNewNama('')
		setNewEmail('')
		setNewPeran('Petugas')
		setNewPassword('')
		setModal(false)
		setPage(1)
		info(`Pengguna ${baru.nama} berhasil ditambahkan dan undangan terkirim.`)
	}

	const masyarakatAll = hitungPeran('Masyarakat')
	const petugasAll = hitungPeran('Petugas')
	const adminAll = hitungPeran('Admin')

	const activeRoleDoc = roleDescriptions[newPeran] ?? roleDescriptions.Petugas

	return (
		<div className="space-y-6">
			{/* Breadcrumb & Header */}
			<div>
				<nav
					aria-label="Breadcrumb"
					className="flex items-center gap-2 text-xs text-muted-foreground"
				>
					<span>Portal Admin</span>
					<span aria-hidden="true">/</span>
					<span className="font-medium text-foreground">
						Manajemen Pengguna
					</span>
				</nav>

				<div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
							Manajemen Pengguna
						</h1>
						<p className="mt-1.5 text-sm text-muted-foreground">
							Kelola akun masyarakat, petugas verifikator, dan administrator
							sistem LaporCepat.
						</p>
					</div>

					<Dialog open={modal} onOpenChange={setModal}>
						<DialogTrigger
							render={
								<Button size="lg">
									<PlusIcon className="size-4" aria-hidden="true" />
									Tambah Pengguna
								</Button>
							}
						/>

						<DialogContent className="sm:max-w-md">
							<form id="add-user-form" onSubmit={tambah} className="space-y-4">
								<DialogHeader>
									<DialogTitle>Tambah Pengguna Baru</DialogTitle>
									<DialogDescription>
										Akun baru akan menerima email undangan resmi Pemkab Bandung
										untuk mengaktifkan akun dan membuat kata sandi.
									</DialogDescription>
								</DialogHeader>

								<FieldGroup>
									<Field>
										<Label htmlFor="nama">Nama Lengkap *</Label>
										<Input
											id="nama"
											name="nama"
											type="text"
											value={newNama}
											onChange={(e) => setNewNama(e.target.value)}
											placeholder="Andi Pratama, S.Kom"
											required
										/>
									</Field>

									<Field>
										<Label htmlFor="email">
											Alamat Email Resmi / Pengguna *
										</Label>
										<Input
											id="email"
											name="email"
											type="email"
											value={newEmail}
											onChange={(e) => setNewEmail(e.target.value)}
											placeholder="andi.pratama@bandungkab.go.id"
											required
										/>
									</Field>

									<Field>
										<Label htmlFor="password">Kata Sandi Awal *</Label>
										<Input
											id="password"
											name="password"
											type="password"
											value={newPassword}
											onChange={(e) => setNewPassword(e.target.value)}
											placeholder="Minimal 8 karakter"
											minLength={8}
											required
										/>
									</Field>

									<Field>
										<Label htmlFor="peran">Peran Akses Sistem *</Label>
										<Select
											value={newPeran}
											onValueChange={(val) => {
												if (val) setNewPeran(val)
											}}
										>
											<SelectTrigger id="peran" className="w-full">
												<SelectValue placeholder="Pilih peran" />
											</SelectTrigger>
											<SelectContent>
												<SelectGroup>
													<SelectLabel>Peran</SelectLabel>
													{peranList.map((p) => (
														<SelectItem key={p} value={p}>
															{p}
														</SelectItem>
													))}
												</SelectGroup>
											</SelectContent>
										</Select>

										<div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
											{peranList.slice(1).map((p) => {
												const active = newPeran === p
												return (
													<button
														key={p}
														type="button"
														onClick={() => setNewPeran(p)}
														aria-pressed={active}
														className={`rounded-lg border py-1.5 text-xs font-semibold transition-colors ${
															active
																? 'border-primary bg-accent text-primary'
																: 'border-border bg-background text-muted-foreground hover:text-foreground'
														}`}
													>
														{p}
													</button>
												)
											})}
										</div>
									</Field>
								</FieldGroup>

								<div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
									<Info
										className="mt-0.5 size-4 shrink-0 text-primary"
										aria-hidden="true"
									/>
									<div>
										<p className="font-bold">{activeRoleDoc.title}</p>
										<p className="mt-0.5 leading-relaxed">
											{activeRoleDoc.desc}
										</p>
									</div>
								</div>

								<DialogFooter>
									<DialogClose
										render={
											<Button variant="outline" type="button">
												Batal
											</Button>
										}
									/>
									<Button type="submit" form="add-user-form">
										Kirim Undangan &amp; Tambahkan
									</Button>
								</DialogFooter>
							</form>
						</DialogContent>
					</Dialog>
				</div>
			</div>

			{/* 4 KPI Cards */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<div className="rounded-xl border border-border bg-card p-5 shadow-xs">
					<p className="text-2xl font-bold tracking-tight text-foreground">
						{users.length}
					</p>
					<p className="mt-1 text-xs font-semibold text-muted-foreground">
						Total Pengguna Terdaftar
					</p>
				</div>

				<div className="rounded-xl border border-border bg-card p-5 shadow-xs">
					<p className="text-2xl font-bold tracking-tight text-primary">
						{masyarakatAll.length}
					</p>
					<p className="mt-1 text-xs text-muted-foreground">
						Masyarakat ({masyarakatAll.filter((u) => u.aktif).length} aktif ·{' '}
						{masyarakatAll.filter((u) => !u.aktif).length} nonaktif)
					</p>
				</div>

				<div className="rounded-xl border border-border bg-card p-5 shadow-xs">
					<p className="text-2xl font-bold tracking-tight text-primary">
						{petugasAll.length}
					</p>
					<p className="mt-1 text-xs text-muted-foreground">
						Petugas Verifikator ({petugasAll.filter((u) => u.aktif).length}{' '}
						aktif · {petugasAll.filter((u) => !u.aktif).length} nonaktif)
					</p>
				</div>

				<div className="rounded-xl border border-border bg-card p-5 shadow-xs">
					<p className="text-2xl font-bold tracking-tight text-foreground">
						{adminAll.length}
					</p>
					<p className="mt-1 text-xs text-muted-foreground">
						Admin Sistem (Akses penuh)
					</p>
				</div>
			</div>

			{/* Filter + Table Card */}
			<div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
				<div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
					<div className="flex flex-wrap items-center gap-3">
						<div className="relative w-full sm:w-64">
							<Search
								className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
								aria-hidden="true"
							/>
							<Input
								type="search"
								value={cari}
								onChange={(e) => {
									setCari(e.target.value)
									setPage(1)
								}}
								placeholder="Cari nama atau email..."
								className="h-9 bg-background pl-9"
								aria-label="Cari nama atau email pengguna"
							/>
						</div>

						<Select
							value={peran}
							onValueChange={(val) => {
								setPeran(val ?? 'Semua peran')
								setPage(1)
							}}
							aria-label="Filter peran"
						>
							<SelectTrigger className="h-9 w-full bg-background sm:w-40">
								<SelectValue placeholder="Pilih peran" />
							</SelectTrigger>
							<SelectContent>
								<SelectGroup>
									<SelectLabel>Peran</SelectLabel>
									{['Semua peran', ...peranList].map((p) => (
										<SelectItem key={p} value={p}>
											{p}
										</SelectItem>
									))}
								</SelectGroup>
							</SelectContent>
						</Select>

						<Select
							value={status}
							onValueChange={(val) => {
								setStatus(val ?? 'Semua status')
								setPage(1)
							}}
							aria-label="Filter status"
						>
							<SelectTrigger className="h-9 w-full bg-background sm:w-40">
								<SelectValue placeholder="Pilih status" />
							</SelectTrigger>
							<SelectContent>
								<SelectGroup>
									<SelectLabel>Status</SelectLabel>
									{['Semua status', 'Aktif', 'Nonaktif'].map((p) => (
										<SelectItem key={p} value={p}>
											{p}
										</SelectItem>
									))}
								</SelectGroup>
							</SelectContent>
						</Select>
					</div>

					<span className="text-xs text-muted-foreground">
						Menampilkan {activeUsers.length} dari {tampil.length} pengguna
					</span>
				</div>

				{pesan && (
					<output className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-blue-200 bg-gov-tint-blue px-5 py-2.5 text-xs font-semibold text-gov-tint-blue-fg dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200">
						<span className="inline-flex items-center gap-2">
							<CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
							<span>{pesan}</span>
						</span>
						<span className="text-[11px] font-medium">
							Tercatat di Log Audit Admin
						</span>
					</output>
				)}

				<Table responsive ariaLabel="Daftar pengguna sistem">
					<TableHeader>
						<TableRow>
							<TableHead>Nama Pengguna &amp; Email</TableHead>
							<TableHead>Peran Akses</TableHead>
							<TableHead>Status Akun</TableHead>
							<TableHead>Bergabung</TableHead>
							<TableHead className="text-right">Tindakan</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{memuat && (
							<TableRow>
								<TableCell className="py-8 text-center" colSpan={5}>
									Memuat daftar pengguna...
								</TableCell>
							</TableRow>
						)}
						{activeUsers.map((u) => {
							const isSelf =
								currentUserId !== null && String(u.id) === currentUserId
							return (
								<TableRow key={u.id}>
									<TableCell data-label="Pengguna" className="py-3.5">
										<div className="flex items-center gap-3">
											<span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-primary">
												{getInitials(u.nama)}
											</span>
											<div className="min-w-0 text-left">
												<div className="flex items-center gap-2">
													<p className="truncate font-semibold text-foreground">
														{u.nama}
													</p>
													{isSelf && (
														<Badge variant="outline" className="text-[10px]">
															Anda
														</Badge>
													)}
												</div>
												<p className="truncate text-xs text-muted-foreground">
													{u.email}
												</p>
											</div>
										</div>
									</TableCell>

									<TableCell data-label="Peran">
										<Select
											value={u.peran}
											disabled={isSelf}
											onValueChange={(val) => {
												if (val) ubahPeran(u.id, val)
											}}
											aria-label={`Peran ${u.nama}`}
										>
											<SelectTrigger
												disabled={isSelf}
												title={
													isSelf
														? 'Peran akun yang sedang digunakan tidak dapat diubah'
														: undefined
												}
												className="h-8 w-full bg-background text-xs font-semibold sm:w-36"
											>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectGroup>
													<SelectLabel>Peran</SelectLabel>
													{peranList.map((p) => (
														<SelectItem key={p} value={p}>
															{p}
														</SelectItem>
													))}
												</SelectGroup>
											</SelectContent>
										</Select>
									</TableCell>

									<TableCell data-label="Status">
										<Badge variant={u.aktif ? 'tint' : 'secondary'}>
											{u.aktif ? 'Aktif' : 'Nonaktif'}
										</Badge>
									</TableCell>

									<TableCell
										data-label="Bergabung"
										className="text-xs text-muted-foreground"
									>
										{u.bergabung}
									</TableCell>

									<TableCell data-label="Tindakan" className="sm:text-right">
										<Button
											type="button"
											size="sm"
											variant={u.aktif ? 'outline' : 'secondary'}
											disabled={isSelf}
											title={
												isSelf
													? 'Status akun yang sedang digunakan tidak dapat diubah'
													: undefined
											}
											onClick={() => toggleAktif(u)}
										>
											{u.aktif ? 'Nonaktifkan' : 'Aktifkan'}
										</Button>
									</TableCell>
								</TableRow>
							)
						})}
					</TableBody>
				</Table>

				{tampil.length === 0 && (
					<div className="border-t border-border px-6 py-12 text-center">
						<p className="text-sm font-semibold text-foreground">
							Tidak ada pengguna ditemukan
						</p>
						<p className="mt-1 text-xs text-muted-foreground">
							Coba ubah filter peran, status, atau kata kunci pencarian.
						</p>
					</div>
				)}

				<div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-3.5 text-xs text-muted-foreground">
					<p>
						Menampilkan{' '}
						<span className="font-semibold text-foreground">
							{tampil.length === 0 ? 0 : startIndex + 1}–{endIndex}
						</span>{' '}
						dari {tampil.length} pengguna sistem
					</p>

					<div className="flex items-center gap-1.5">
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={safePage <= 1}
							onClick={() => setPage((p) => Math.max(1, p - 1))}
						>
							← Sebelumnya
						</Button>
						{pageNumbers.map((num) => (
							<button
								key={num}
								type="button"
								onClick={() => setPage(num)}
								aria-current={safePage === num ? 'page' : undefined}
								className={`flex size-8 items-center justify-center rounded-md border text-xs font-semibold transition-colors ${
									safePage === num
										? 'border-primary bg-primary text-primary-foreground'
										: 'border-border bg-card text-foreground hover:bg-muted'
								}`}
							>
								{num}
							</button>
						))}
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={safePage >= totalPages}
							onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
						>
							Berikutnya →
						</Button>
					</div>
				</div>
			</div>
		</div>
	)
}
