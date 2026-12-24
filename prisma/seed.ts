import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { hashPassword } from 'better-auth/crypto'
import { dummyAccounts, dummyUsers } from '../src/const/accounts'
import { kecamatan } from '../src/const/kecamatan'
import { OPD_OPTIONS } from '../src/const/opd'
import {
	DUMMY_PENGADUAN,
	type PengaduanKategori,
	SLA_STANDAR
} from '../src/const/pengaduan'
import { PrismaClient } from '../src/generated/prisma/client'

const DATABASE_URL = process.env.DATABASE_URL
if (!DATABASE_URL) {
	throw new Error('DATABASE_URL is not defined')
}

const adapter = new PrismaPg(DATABASE_URL)
const db = new PrismaClient({ adapter })

const legacyDistrictIds: Record<string, string> = {
	soreang: 'dist-soreang',
	banjaran: 'dist-banjaran',
	dayeuhkolot: 'dist-dayeuhkolot',
	cileunyi: 'dist-cileunyi',
	majalaya: 'dist-majalaya',
	rancaekek: 'dist-rancaekek'
}

function getDistrictId(name: string) {
	const district = kecamatan.find((item) => item.label === name)
	if (!district) {
		throw new Error(`Kecamatan "${name}" tidak ditemukan di const/kecamatan.ts`)
	}
	return legacyDistrictIds[district.value] ?? district.value
}

function parseIndonesianDate(value: string) {
	const months: Record<string, number> = {
		Jan: 0,
		Feb: 1,
		Mar: 2,
		Apr: 3,
		Mei: 4,
		Jun: 5,
		Jul: 6,
		Agu: 7,
		Sep: 8,
		Okt: 9,
		Nov: 10,
		Des: 11
	}
	const match = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(value)
	const month = match ? months[match[2]] : undefined
	if (!match || month === undefined) {
		throw new Error(`Tanggal dummy tidak valid: ${value}`)
	}
	return new Date(Date.UTC(Number(match[3]), month, Number(match[1]), 5))
}

function addDays(date: Date, days: number) {
	return new Date(date.getTime() + days * 86_400_000)
}

async function upsertUserWithCredential(params: {
	id: string
	name: string
	email: string
	password: string
	role: 'PELAPOR' | 'ADMIN' | 'OPD'
	isActive?: boolean
	createdAt?: Date
}) {
	const hashedPassword = await hashPassword(params.password)
	const email = params.email.toLowerCase()

	const existing = await db.user.findUnique({ where: { email } })
	const user = existing
		? await db.user.update({
				where: { id: existing.id },
				data: {
					name: params.name,
					role: params.role,
					isActive: params.isActive ?? true,
					...(params.createdAt ? { createdAt: params.createdAt } : {})
				}
			})
		: await db.user.create({
				data: {
					id: params.id,
					name: params.name,
					email,
					emailVerified: true,
					role: params.role,
					isActive: params.isActive ?? true,
					...(params.createdAt ? { createdAt: params.createdAt } : {})
				}
			})

	const existingAccount = await db.account.findFirst({
		where: { userId: user.id, providerId: 'credential' }
	})

	if (existingAccount) {
		await db.account.update({
			where: { id: existingAccount.id },
			data: { password: hashedPassword, accountId: user.id }
		})
	} else {
		await db.account.create({
			data: {
				accountId: user.id,
				providerId: 'credential',
				userId: user.id,
				password: hashedPassword
			}
		})
	}

	return user
}

async function main() {
	// 1. Kecamatan (District)
	const districtsData = kecamatan.map((district) => ({
		id: legacyDistrictIds[district.value] ?? district.value,
		name: district.label
	}))
	for (const d of districtsData) {
		await db.district.upsert({
			where: { id: d.id },
			update: { name: d.name },
			create: d
		})
	}

	// 2. Desa / Kelurahan (SubDistrict)
	const subDistrictsData = [
		{ id: 'sub-pamekaran', name: 'Pamekaran' },
		{ id: 'sub-banjaran', name: 'Banjaran Wetan' },
		{ id: 'sub-citeureup', name: 'Citeureup' },
		{ id: 'sub-cileunyi', name: 'Cileunyi Wetan' },
		{ id: 'sub-majalaya', name: 'Majalaya' },
		{ id: 'sub-rancaekek', name: 'Rancaekek Kulon' },
		...Array.from(
			new Set(DUMMY_PENGADUAN.map((complaint) => complaint.kecamatan))
		).map((name) => {
			const district = kecamatan.find((item) => item.label === name)
			if (!district) {
				throw new Error(`Kecamatan "${name}" tidak ditemukan`)
			}
			return {
				id: `sub-demo-${district.value}`,
				name: `${name} (Area contoh)`
			}
		})
	]
	for (const sd of subDistrictsData) {
		await db.subDistrict.upsert({
			where: { id: sd.id },
			update: { name: sd.name },
			create: sd
		})
	}

	// 3. OPD (Department)
	const departmentCodes: Record<(typeof OPD_OPTIONS)[number], string> = {
		'Dinas PUPR': 'PUPR',
		'Dinas Perhubungan': 'DISHUB',
		'Dinas Lingkungan Hidup': 'DLH',
		'Dinas Kesehatan': 'DINKES',
		'Dinas Pendidikan': 'DISDIK'
	}
	const departmentsData = OPD_OPTIONS.map((name) => {
		const code = departmentCodes[name]
		return { id: `dept-${code.toLowerCase()}`, code, name, isActive: true }
	})
	for (const dept of departmentsData) {
		await db.department.upsert({
			where: { code: dept.code },
			update: { name: dept.name, isActive: dept.isActive },
			create: dept
		})
	}

	// Kategori pengaduan & standar SLA
	const categoryDescriptions: Record<PengaduanKategori, string> = {
		'Jalan & jembatan': 'Lubang, retak, jembatan rusak, dan marka jalan pudar.',
		'Penerangan jalan': 'Lampu padam, tiang miring, dan kabel menjuntai.',
		'Drainase & banjir': 'Selokan tersumbat, genangan air, dan tanggul rusak.',
		'Taman & ruang terbuka':
			'Fasilitas taman kota, lapangan, dan area publik warga.',
		'Transportasi umum':
			'Halte, terminal, rambu lalu lintas, dan sarana angkutan.',
		'Kesehatan & pendidikan': 'Puskesmas, posyandu, dan sarana sekolah negeri.'
	}
	for (const [name, sla] of Object.entries(SLA_STANDAR)) {
		const category = {
			description: categoryDescriptions[name as PengaduanKategori],
			responseDays: sla.responsHari,
			resolutionDays: sla.selesaiHari
		}
		await db.complaintCategory.upsert({
			where: { name },
			update: category,
			create: { name, ...category }
		})
	}

	// 4. Akun Admin, Petugas & Pelapor
	await upsertUserWithCredential({
		id: 'user-admin-1',
		name: 'Hendra Gunawan',
		email: 'admin@laporcepat.com',
		password: 'admin123',
		role: 'ADMIN'
	})

	const petugas = await upsertUserWithCredential({
		id: 'user-petugas-1',
		name: 'Rina Marlina (Petugas)',
		email: 'petugas@laporcepat.com',
		password: 'petugas123',
		role: 'OPD'
	})

	const pelapor = await upsertUserWithCredential({
		id: 'user-pelapor-1',
		name: 'Budi Santoso',
		email: 'budi.santoso@email.com',
		password: 'pelapor123',
		role: 'PELAPOR'
	})

	for (const [index, account] of dummyAccounts.entries()) {
		const existingProfile = await db.reporterProfile.findUnique({
			where: { nik: account.nik },
			select: { userId: true }
		})
		const user =
			account.email.toLowerCase() === pelapor.email.toLowerCase()
				? pelapor
				: existingProfile
					? await db.user.findUniqueOrThrow({
							where: { id: existingProfile.userId }
						})
					: await upsertUserWithCredential({
							id: `user-demo-${index + 1}`,
							name: account.namaLengkap,
							email: account.email,
							password: 'pelapor123',
							role: 'PELAPOR'
						})
		const profile = {
			nik: account.nik,
			phoneNumber: account.nomorPonsel,
			districtId: getDistrictId(account.kecamatan)
		}
		await db.reporterProfile.upsert({
			where: { userId: user.id },
			update: profile,
			create: { userId: user.id, ...profile }
		})
	}

	for (const [index, user] of dummyUsers.entries()) {
		await upsertUserWithCredential({
			id: `user-demo-role-${index + 1}`,
			name: user.nama,
			email: user.email,
			password:
				user.peran === 'Admin'
					? 'admin123'
					: user.peran === 'Petugas'
						? 'petugas123'
						: 'pelapor123',
			role:
				user.peran === 'Admin'
					? 'ADMIN'
					: user.peran === 'Petugas'
						? 'OPD'
						: 'PELAPOR',
			isActive: user.aktif,
			createdAt: parseIndonesianDate(user.bergabung)
		})
	}

	// 5. Contoh Pengaduan
	const complaintsData = [
		{
			id: 'PGD-2610-0148',
			category: 'Drainase & banjir',
			title: 'Gorong-gorong amblas di depan sekolah',
			description:
				'Gorong-gorong amblas cukup dalam di bahu jalan sehingga membahayakan siswa dan pengendara.',
			address: 'Depan SDN Rancaekek 1, Jl. Raya Rancaekek',
			coordinates: '-6.9612, 107.7564',
			incidentDate: new Date('2026-10-20T08:00:00+07:00'),
			attachmentUrls: [],
			reporterId: pelapor.id,
			districtId: 'dist-rancaekek',
			subDistrictId: 'sub-rancaekek',
			departmentId: null,
			status: 'MENUNGGU' as const,
			priority: 'SEDANG' as const,
			lastResponseAt: null,
			finishedAt: null
		},
		{
			id: 'PGD-2610-0147',
			category: 'Penerangan jalan',
			title: 'Lampu penerangan jalan padam di Jl. Raya Soreang',
			description:
				'Lima titik lampu PJU padam selama empat malam berturut-turut membuat area gelap gulita.',
			address: 'Jl. Raya Soreang KM 14, dekat Kantor Pos',
			coordinates: '-7.0268, 107.5194',
			incidentDate: new Date('2026-10-21T19:30:00+07:00'),
			attachmentUrls: [],
			reporterId: pelapor.id,
			districtId: 'dist-soreang',
			subDistrictId: 'sub-pamekaran',
			departmentId: null,
			status: 'MENUNGGU' as const,
			priority: 'TINGGI' as const,
			lastResponseAt: null,
			finishedAt: null
		},
		{
			id: 'PGD-2610-0151',
			category: 'Kesehatan & pendidikan',
			title: 'Atap posyandu bocor saat hujan',
			description:
				'Atap ruang pelayanan posyandu bocor di beberapa titik sehingga air menggenangi lantai.',
			address: 'Posyandu Mawar, Banjaran Wetan',
			coordinates: '-7.0445, 107.5881',
			incidentDate: new Date('2026-10-13T10:15:00+07:00'),
			attachmentUrls: [],
			reporterId: pelapor.id,
			districtId: 'dist-banjaran',
			subDistrictId: 'sub-banjaran',
			departmentId: 'dept-dinkes',
			status: 'DIPROSES' as const,
			priority: 'TINGGI' as const,
			lastResponseAt: new Date('2026-10-14T09:30:00+07:00'),
			finishedAt: null
		},
		{
			id: 'PGD-2610-0149',
			category: 'Taman & ruang terbuka',
			title: 'Taman kota rusak, bangku patah',
			description:
				'Tiga bangku taman patah dan terdapat paku mencuat di area bermain anak.',
			address: 'Taman Kota Cileunyi',
			coordinates: '-6.9389, 107.7521',
			incidentDate: new Date('2026-10-12T15:00:00+07:00'),
			attachmentUrls: [],
			reporterId: pelapor.id,
			districtId: 'dist-cileunyi',
			subDistrictId: 'sub-cileunyi',
			departmentId: 'dept-dlh',
			status: 'SELESAI' as const,
			priority: 'RENDAH' as const,
			lastResponseAt: new Date('2026-10-14T11:00:00+07:00'),
			finishedAt: new Date('2026-10-18T16:00:00+07:00')
		},
		{
			id: 'PGD-2610-0140',
			category: 'Jalan & jembatan',
			title: 'Jalan tol berlubang di KM 142',
			description: 'Terdapat lubang di lajur kiri jalan tol.',
			address: 'Ruas Tol Purbaleunyi KM 142',
			coordinates: null,
			incidentDate: new Date('2026-10-10T07:20:00+07:00'),
			attachmentUrls: [],
			reporterId: pelapor.id,
			districtId: 'dist-dayeuhkolot',
			subDistrictId: 'sub-citeureup',
			departmentId: null,
			status: 'DITOLAK' as const,
			priority: 'SEDANG' as const,
			lastResponseAt: new Date('2026-10-11T10:00:00+07:00'),
			finishedAt: null
		}
	]

	for (const c of complaintsData) {
		await db.complaint.upsert({
			where: { id: c.id },
			update: {
				createdAt: c.incidentDate,
				departmentId: c.departmentId
			},
			create: {
				id: c.id,
				category: c.category,
				title: c.title,
				description: c.description,
				address: c.address,
				coordinates: c.coordinates,
				incidentDate: c.incidentDate,
				createdAt: c.incidentDate,
				attachmentUrls: c.attachmentUrls,
				reporterId: c.reporterId,
				districtId: c.districtId,
				subDistrictId: c.subDistrictId,
				departmentId: c.departmentId
			}
		})

		await db.complaintCondition.upsert({
			where: { complaintId: c.id },
			update: {
				status: c.status,
				priority: c.priority,
				createdAt: c.incidentDate,
				lastResponseAt: c.lastResponseAt,
				finishedAt: c.finishedAt
			},
			create: {
				complaintId: c.id,
				status: c.status,
				priority: c.priority,
				createdAt: c.incidentDate,
				lastResponseAt: c.lastResponseAt,
				finishedAt: c.finishedAt
			}
		})
	}

	const mockStatusMap = {
		Diterima: 'MENUNGGU',
		Diverifikasi: 'MENUNGGU',
		Diproses: 'DIPROSES',
		Selesai: 'SELESAI',
		Ditolak: 'DITOLAK'
	} as const
	const departmentIdByMockName: Record<string, string> = {
		'Dinas PUTR': 'dept-pupr',
		'Dinas Perhubungan': 'dept-dishub',
		'Dinas Lingkungan Hidup': 'dept-dlh',
		'Dinas Kesehatan': 'dept-dinkes',
		'Dinas Pendidikan': 'dept-disdik'
	}

	for (const mock of DUMMY_PENGADUAN) {
		const createdAt = parseIndonesianDate(mock.tanggal)
		const district = kecamatan.find((item) => item.label === mock.kecamatan)
		if (!district) {
			throw new Error(`Kecamatan "${mock.kecamatan}" tidak ditemukan`)
		}
		const status = mockStatusMap[mock.status]
		const departmentId = departmentIdByMockName[mock.opd] ?? null
		const finishedAt =
			status === 'SELESAI' || status === 'DITOLAK'
				? addDays(createdAt, 2)
				: null
		const lastResponseAt =
			status === 'MENUNGGU' && mock.status === 'Diterima'
				? null
				: addDays(createdAt, 1)

		await db.complaint.upsert({
			where: { id: mock.id },
			update: {
				category: mock.kategori,
				title: mock.judul,
				address: mock.lokasi,
				incidentDate: createdAt,
				createdAt,
				isAnonymous: mock.anonim,
				reporterId: pelapor.id,
				districtId: getDistrictId(mock.kecamatan),
				subDistrictId: `sub-demo-${district.value}`,
				departmentId
			},
			create: {
				id: mock.id,
				category: mock.kategori,
				title: mock.judul,
				description: `Data contoh untuk laporan: ${mock.judul}.`,
				address: mock.lokasi,
				incidentDate: createdAt,
				createdAt,
				attachmentUrls: [],
				isAnonymous: mock.anonim,
				reporterId: pelapor.id,
				districtId: getDistrictId(mock.kecamatan),
				subDistrictId: `sub-demo-${district.value}`,
				departmentId
			}
		})

		await db.complaintCondition.upsert({
			where: { complaintId: mock.id },
			update: {
				status,
				priority: 'SEDANG',
				createdAt,
				lastResponseAt,
				finishedAt
			},
			create: {
				complaintId: mock.id,
				status,
				priority: 'SEDANG',
				createdAt,
				lastResponseAt,
				finishedAt
			}
		})

		if (status === 'DITOLAK') {
			await db.complaintRejection.upsert({
				where: { complaintId: mock.id },
				update: {
					reason: 'Data contoh penolakan',
					description: `Alasan penolakan untuk laporan "${mock.judul}".`,
					isActive: true,
					verifierId: petugas.id
				},
				create: {
					complaintId: mock.id,
					reason: 'Data contoh penolakan',
					description: `Alasan penolakan untuk laporan "${mock.judul}".`,
					isActive: true,
					verifierId: petugas.id
				}
			})
		}
	}

	await db.complaintRejection.upsert({
		where: { complaintId: 'PGD-2610-0140' },
		update: {
			reason: 'Bukan wewenang pemerintah Kabupaten Bandung',
			description:
				'Ruas jalan tol merupakan kewenangan pengelola jalan tol/pusat.',
			isActive: true,
			verifierId: petugas.id
		},
		create: {
			complaintId: 'PGD-2610-0140',
			reason: 'Bukan wewenang pemerintah Kabupaten Bandung',
			description:
				'Ruas jalan tol merupakan kewenangan pengelola jalan tol/pusat.',
			isActive: true,
			verifierId: petugas.id
		}
	})

	const historyCount = await db.complaintHistory.count({
		where: { complaintId: 'PGD-2610-0151' }
	})
	if (historyCount === 0) {
		await db.complaintHistory.create({
			data: {
				complaintId: 'PGD-2610-0151',
				actorId: petugas.id,
				activityType: 'DISPOSISI',
				note: 'Laporan valid dan didisposisikan ke Dinas Kesehatan.',
				createdAt: new Date('2026-10-14T09:30:00+07:00')
			}
		})
	}

	// 6. Riwayat contoh, sumber linimasa pengaduan
	const seededComplaints = await db.complaint.findMany({
		where: {
			id: { in: [...complaintsData, ...DUMMY_PENGADUAN].map((c) => c.id) },
			histories: { none: { activityType: 'DITERIMA' } }
		},
		include: { condition: true, department: true, histories: true }
	})
	for (const c of seededComplaints) {
		const { status, lastResponseAt, finishedAt } = c.condition ?? {}
		await db.complaintHistory.create({
			data: {
				complaintId: c.id,
				actorId: c.reporterId,
				activityType: 'DITERIMA',
				note: `Laporan diterima sistem dengan nomor tiket ${c.id}.`,
				createdAt: c.createdAt
			}
		})
		if (
			(status === 'DIPROSES' || status === 'SELESAI') &&
			lastResponseAt &&
			c.histories.length === 0
		) {
			await db.complaintHistory.create({
				data: {
					complaintId: c.id,
					actorId: petugas.id,
					activityType: 'DISPOSISI',
					note: `Laporan valid dan didisposisikan ke ${c.department?.name}.`,
					createdAt: lastResponseAt
				}
			})
		}
		if (status === 'SELESAI' && finishedAt) {
			await db.complaintHistory.create({
				data: {
					complaintId: c.id,
					actorId: petugas.id,
					activityType: 'SELESAI',
					note: 'Penanganan selesai.',
					createdAt: finishedAt
				}
			})
		}
		if (status === 'DITOLAK') {
			await db.complaintHistory.create({
				data: {
					complaintId: c.id,
					actorId: petugas.id,
					activityType: 'PENOLAKAN',
					note: 'Laporan ditolak oleh verifikator.',
					createdAt: finishedAt ?? lastResponseAt ?? c.createdAt
				}
			})
		}
	}

	console.log('Seed BE-04 berhasil dijalankan.')
}

main()
	.catch((err) => {
		console.error('Seed gagal:', err)
		process.exit(1)
	})
	.finally(async () => {
		await db.$disconnect()
	})
