import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { hashPassword } from 'better-auth/crypto'
import { PrismaClient } from '../src/generated/prisma/client'

const DATABASE_URL = process.env.DATABASE_URL
if (!DATABASE_URL) {
	throw new Error('DATABASE_URL is not defined')
}

const adapter = new PrismaPg(DATABASE_URL)
const db = new PrismaClient({ adapter })

async function upsertUserWithCredential(params: {
	id: string
	name: string
	email: string
	password: string
	role: 'PELAPOR' | 'ADMIN' | 'OPD'
}) {
	const hashedPassword = await hashPassword(params.password)
	const email = params.email.toLowerCase()

	const existing = await db.user.findUnique({ where: { email } })
	const user = existing
		? await db.user.update({
				where: { id: existing.id },
				data: { name: params.name, role: params.role }
			})
		: await db.user.create({
				data: {
					id: params.id,
					name: params.name,
					email,
					emailVerified: true,
					role: params.role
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
	const districtsData = [
		{ id: 'dist-soreang', name: 'Soreang' },
		{ id: 'dist-banjaran', name: 'Banjaran' },
		{ id: 'dist-dayeuhkolot', name: 'Dayeuhkolot' },
		{ id: 'dist-cileunyi', name: 'Cileunyi' },
		{ id: 'dist-majalaya', name: 'Majalaya' },
		{ id: 'dist-rancaekek', name: 'Rancaekek' }
	]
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
		{ id: 'sub-rancaekek', name: 'Rancaekek Kulon' }
	]
	for (const sd of subDistrictsData) {
		await db.subDistrict.upsert({
			where: { id: sd.id },
			update: { name: sd.name },
			create: sd
		})
	}

	// 3. OPD (Department)
	const departmentsData = [
		{ id: 'dept-pupr', code: 'PUPR', name: 'Dinas PUPR', isActive: true },
		{
			id: 'dept-dishub',
			code: 'DISHUB',
			name: 'Dinas Perhubungan',
			isActive: true
		},
		{
			id: 'dept-dlh',
			code: 'DLH',
			name: 'Dinas Lingkungan Hidup',
			isActive: true
		},
		{ id: 'dept-dinkes', code: 'DINKES', name: 'Dinas Kesehatan', isActive: true },
		{
			id: 'dept-disdik',
			code: 'DISDIK',
			name: 'Dinas Pendidikan',
			isActive: true
		}
	]
	for (const dept of departmentsData) {
		await db.department.upsert({
			where: { code: dept.code },
			update: { name: dept.name, isActive: dept.isActive },
			create: dept
		})
	}

	// 4. Akun Petugas & Pelapor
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

	await db.reporterProfile.upsert({
		where: { userId: pelapor.id },
		update: {
			nik: '3204010303880003',
			phoneNumber: '081234567803',
			districtId: 'dist-banjaran'
		},
		create: {
			userId: pelapor.id,
			nik: '3204010303880003',
			phoneNumber: '081234567803',
			districtId: 'dist-banjaran'
		}
	})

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
				lastResponseAt: c.lastResponseAt,
				finishedAt: c.finishedAt
			},
			create: {
				complaintId: c.id,
				status: c.status,
				priority: c.priority,
				lastResponseAt: c.lastResponseAt,
				finishedAt: c.finishedAt
			}
		})
	}

	await db.complaintRejection.upsert({
		where: { complaintId: 'PGD-2610-0140' },
		update: {
			reason: 'Bukan wewenang pemerintah Kabupaten Bandung',
			description: 'Ruas jalan tol merupakan kewenangan pengelola jalan tol/pusat.',
			isActive: true,
			verifierId: petugas.id
		},
		create: {
			complaintId: 'PGD-2610-0140',
			reason: 'Bukan wewenang pemerintah Kabupaten Bandung',
			description: 'Ruas jalan tol merupakan kewenangan pengelola jalan tol/pusat.',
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
				note: 'Laporan valid dan didisposisikan ke Dinas Kesehatan.'
			}
		})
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
