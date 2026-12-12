'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import AdminDashboard from './dashboard'
import AdminPengguna from './pengguna'

function AdminContent() {
	const searchParams = useSearchParams()
	const tab = searchParams.get('tab')
	const modal = searchParams.get('modal')

	const isPengguna = tab === 'pengguna' || modal === 'tambah-pengguna'

	return (
		<div className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-8 lg:px-20">
			{isPengguna ? (
				<AdminPengguna defaultOpenModal={modal === 'tambah-pengguna'} />
			) : (
				<AdminDashboard />
			)}
		</div>
	)
}

export default function Admin() {
	return (
		<Suspense fallback={null}>
			<AdminContent />
		</Suspense>
	)
}
