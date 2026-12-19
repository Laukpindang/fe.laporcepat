/**
 * Seed data referensi BE-02 (kategori pengaduan & kelurahan per kecamatan).
 * Jalankan SETELAH prisma/seed.ts:
 *   npx tsx prisma/seed-referensi.ts
 * Aman dijalankan berulang kali (idempotent).
 */
import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'

const DATABASE_URL = process.env.DATABASE_URL
if (!DATABASE_URL) {
	throw new Error('DATABASE_URL is not defined')
}

const db = new PrismaClient({ adapter: new PrismaPg(DATABASE_URL) })

const KATEGORI: Array<{
	name: string
	description: string
	icon: string
	slaResponseDays: number
	slaResolutionDays: number
	defaultDepartmentCode: string | null
}> = [
	{
		name: 'Jalan & jembatan',
		description: 'Lubang, retak, jembatan rusak, dan marka jalan pudar.',
		icon: 'M4 20L9 4h6l5 16M12 8v2m0 4v2',
		slaResponseDays: 2,
		slaResolutionDays: 14,
		defaultDepartmentCode: 'PUPR'
	},
	{
		name: 'Penerangan jalan',
		description: 'Lampu padam, tiang miring, dan kabel menjuntai.',
		icon: 'M12 3a6 6 0 00-3 11.2V17h6v-2.8A6 6 0 0012 3zM10 21h4',
		slaResponseDays: 1,
		slaResolutionDays: 7,
		defaultDepartmentCode: 'DISHUB'
	},
	{
		name: 'Drainase & banjir',
		description: 'Selokan tersumbat, genangan air, dan tanggul rusak.',
		icon: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z',
		slaResponseDays: 1,
		slaResolutionDays: 7,
		defaultDepartmentCode: 'PUPR'
	},
	{
		name: 'Taman & ruang terbuka',
		description: 'Fasilitas taman kota, lapangan, dan area publik warga.',
		icon: 'M12 21v-8m0 0c-3 0-5-2-5-5 3 0 5 2 5 5zm0 0c3 0 5-2 5-5-3 0-5 2-5 5z',
		slaResponseDays: 3,
		slaResolutionDays: 10,
		defaultDepartmentCode: 'DLH'
	},
	{
		name: 'Transportasi umum',
		description: 'Halte, terminal, rambu lalu lintas, dan sarana angkutan.',
		icon: 'M5 16V7a2 2 0 012-2h10a2 2 0 012 2v9M5 16h14M5 16v3m14-3v3M8 12h8',
		slaResponseDays: 2,
		slaResolutionDays: 14,
		defaultDepartmentCode: 'DISHUB'
	},
	{
		name: 'Kesehatan & pendidikan',
		description: 'Puskesmas, posyandu, dan sarana sekolah negeri.',
		icon: 'M12 5v14M5 12h14',
		slaResponseDays: 2,
		slaResolutionDays: 14,
		defaultDepartmentCode: null
	},
	{
		name: 'Lainnya',
		description: 'Fasilitas umum lain di wilayah Kabupaten Bandung.',
		icon: 'M5 12h.01M12 12h.01M19 12h.01',
		slaResponseDays: 2,
		slaResolutionDays: 14,
		defaultDepartmentCode: null
	}
]

// Desa/kelurahan per kecamatan (nama kecamatan harus sama dengan tabel districts)
const KELURAHAN: Record<string, string[]> = {
	Soreang: [
		'Soreang',
		'Pamekaran',
		'Cingcin',
		'Sekarwangi',
		'Karamatmulya',
		'Panyirapan',
		'Parungserab',
		'Sadu',
		'Sukajadi',
		'Sukanagara'
	],
	Kutawaringin: [
		'Kutawaringin',
		'Jatisari',
		'Cilame',
		'Buninagara',
		'Gajahmekar',
		'Kopo',
		'Padasuka',
		'Sukamulya',
		'Jelegong',
		'Cibodas'
	],
	Katapang: [
		'Katapang',
		'Pangauban',
		'Cilampeni',
		'Gandasari',
		'Sangkanhurip',
		'Sukamukti',
		'Banyusari'
	],
	Banjaran: [
		'Banjaran',
		'Banjaran Wetan',
		'Ciapus',
		'Kiangroke',
		'Mekarjaya',
		'Margahurip',
		'Neglasari',
		'Pasirmulya',
		'Sindangpanon',
		'Tarajusari'
	],
	Pameungpeuk: [
		'Bojongkunci',
		'Bojongmanggu',
		'Langonsari',
		'Rancamulya',
		'Rancatungku',
		'Sukasari'
	],
	Pangalengan: [
		'Pangalengan',
		'Margamekar',
		'Margamukti',
		'Margamulya',
		'Pulosari',
		'Lamajang',
		'Sukaluyu',
		'Banjarsari',
		'Wanasuka',
		'Warnasari'
	],
	Ciparay: [
		'Ciparay',
		'Sumbersari',
		'Babakan',
		'Bumiwangi',
		'Ciheulang',
		'Cikoneng',
		'Gunungleutik',
		'Mekarlaksana',
		'Pakutandang',
		'Sarimahi'
	],
	Majalaya: [
		'Majalaya',
		'Majakerta',
		'Majasetra',
		'Bojong',
		'Biru',
		'Padamulya',
		'Padaulun',
		'Sukamaju',
		'Sukamukti',
		'Wangisagara'
	],
	Baleendah: [
		'Baleendah',
		'Andir',
		'Manggahang',
		'Jelekong',
		'Wargamekar',
		'Rancamanyar',
		'Bojongmalaka',
		'Malakasari'
	],
	Dayeuhkolot: [
		'Dayeuhkolot',
		'Citeureup',
		'Cangkuang Kulon',
		'Cangkuang Wetan',
		'Pasawahan',
		'Sukapura'
	],
	Bojongsoang: [
		'Bojongsoang',
		'Bojongsari',
		'Buahbatu',
		'Cipagalo',
		'Lengkong',
		'Tegalluar'
	],
	Cileunyi: [
		'Cileunyi Kulon',
		'Cileunyi Wetan',
		'Cibiru Hilir',
		'Cibiru Wetan',
		'Cimekar',
		'Cinunuk'
	],
	Cicalengka: [
		'Cicalengka Kulon',
		'Cicalengka Wetan',
		'Babakanpeuteuy',
		'Cikuya',
		'Dampit',
		'Margaasih',
		'Nagrog',
		'Narawita',
		'Panenjoan',
		'Tenjolaya'
	],
	Rancaekek: [
		'Rancaekek Kulon',
		'Rancaekek Wetan',
		'Rancaekek Kencana',
		'Bojongloa',
		'Bojongsalam',
		'Cangkuang',
		'Haurpugur',
		'Jelegong',
		'Linggar',
		'Sukamanah'
	],
	Margahayu: [
		'Margahayu Selatan',
		'Margahayu Tengah',
		'Sayati',
		'Sukamenak',
		'Sulaeman'
	],
	Margaasih: [
		'Margaasih',
		'Cigondewah Hilir',
		'Lagadar',
		'Mekarrahayu',
		'Nanjung',
		'Rahayu'
	],
	Cangkuang: [
		'Cangkuang',
		'Bandasari',
		'Ciluncat',
		'Jatisari',
		'Nagrak',
		'Pananjung',
		'Tanjungsari'
	],
	Arjasari: [
		'Arjasari',
		'Ancolmekar',
		'Baros',
		'Batukarut',
		'Lebakwangi',
		'Mangunjaya',
		'Mekarjaya',
		'Patrolsari',
		'Pinggirsari',
		'Wargaluyu'
	],
	Ciwidey: [
		'Ciwidey',
		'Lebakmuncang',
		'Nengkelan',
		'Panundaan',
		'Panyocokan',
		'Rawabogo',
		'Sukawening'
	],
	Rancabali: ['Alamendah', 'Cipelah', 'Indragiri', 'Patengan', 'Sukaresmi'],
	Pasirjambu: [
		'Pasirjambu',
		'Cibodas',
		'Cisondari',
		'Cukanggenteng',
		'Margamulya',
		'Mekarmaju',
		'Sugihmukti',
		'Tenjolaya'
	],
	Cimaung: [
		'Cimaung',
		'Campakamulya',
		'Cikalong',
		'Cipinang',
		'Jagabaya',
		'Malasari',
		'Pasirhuni',
		'Warjabakti'
	],
	Kertasari: [
		'Cibeureum',
		'Cihawuk',
		'Cikembang',
		'Neglawangi',
		'Resmitinggal',
		'Santosa',
		'Sukapura',
		'Tarumajaya'
	],
	Paseh: [
		'Cigentur',
		'Cijagra',
		'Cipaku',
		'Cipedes',
		'Drawati',
		'Karangtunggal',
		'Loa',
		'Mekarpawitan',
		'Sindangsari',
		'Tangsimekar'
	],
	Ibun: [
		'Ibun',
		'Cibeet',
		'Dukuh',
		'Karyalaksana',
		'Laksana',
		'Lampegan',
		'Mekarwangi',
		'Pangguh',
		'Sudi',
		'Talun'
	],
	Solokanjeruk: [
		'Solokanjeruk',
		'Bojongemas',
		'Cibodas',
		'Langensari',
		'Padamukti',
		'Panyadap',
		'Rancakasumba'
	],
	Cikancung: [
		'Cikancung',
		'Cihanyir',
		'Cikasungka',
		'Ciluluk',
		'Hegarmanah',
		'Mandalasari',
		'Srirahayu',
		'Tanjunglaya'
	],
	Nagreg: [
		'Nagreg',
		'Bojong',
		'Ciaro',
		'Ciherang',
		'Citaman',
		'Ganjarsabar',
		'Mandalawangi',
		'Nagreg Kendan'
	],
	Cilengkrang: [
		'Cilengkrang',
		'Cipanjalu',
		'Ciporeat',
		'Girimekar',
		'Jatiendah',
		'Melatiwangi'
	],
	Cimenyan: [
		'Cimenyan',
		'Ciburial',
		'Cikadut',
		'Mandalamekar',
		'Mekarmanik',
		'Mekarsaluyu',
		'Sindanglaya',
		'Padasuka'
	]
}

async function seedKategori() {
	for (const item of KATEGORI) {
		const department = item.defaultDepartmentCode
			? await db.department.findUnique({
					where: { code: item.defaultDepartmentCode },
					select: { id: true }
				})
			: null
		const data = {
			description: item.description,
			icon: item.icon,
			slaResponseDays: item.slaResponseDays,
			slaResolutionDays: item.slaResolutionDays,
			defaultDepartmentId: department?.id ?? null
		}
		await db.complaintCategory.upsert({
			where: { name: item.name },
			update: data,
			create: { name: item.name, ...data }
		})
	}
}

async function linkKelurahanLamaKeKecamatan() {
	// Kelurahan lama (dari seed.ts) belum punya district_id: ambil dari pengaduan yang memakainya
	const unlinked = await db.subDistrict.findMany({
		where: { districtId: null },
		select: {
			id: true,
			complaints: { select: { districtId: true }, take: 1 }
		}
	})
	for (const sub of unlinked) {
		const districtId = sub.complaints[0]?.districtId
		if (districtId) {
			await db.subDistrict.update({
				where: { id: sub.id },
				data: { districtId }
			})
		}
	}
}

async function seedKelurahan() {
	for (const [kecamatanName, kelurahanList] of Object.entries(KELURAHAN)) {
		const district = await db.district.findFirst({
			where: { name: kecamatanName },
			select: { id: true }
		})
		if (!district) {
			console.warn(
				`Kecamatan "${kecamatanName}" tidak ada di database, dilewati`
			)
			continue
		}
		for (const name of kelurahanList) {
			const existing = await db.subDistrict.findFirst({
				where: {
					name,
					OR: [{ districtId: district.id }, { districtId: null }]
				},
				select: { id: true, districtId: true }
			})
			if (!existing) {
				await db.subDistrict.create({
					data: { name, districtId: district.id }
				})
			} else if (!existing.districtId) {
				await db.subDistrict.update({
					where: { id: existing.id },
					data: { districtId: district.id }
				})
			}
		}
	}
}

async function main() {
	await seedKategori()
	await linkKelurahanLamaKeKecamatan()
	await seedKelurahan()
	console.log('Seed referensi BE-02 berhasil dijalankan.')
}

main()
	.catch((err) => {
		console.error('Seed referensi gagal:', err)
		process.exit(1)
	})
	.finally(async () => {
		await db.$disconnect()
	})
