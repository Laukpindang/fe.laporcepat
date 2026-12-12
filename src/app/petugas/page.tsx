'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import Log from './log'
import SLA from './sla'
import Verifikasi from './verifikasi'

type PetugasTab = 'verifikasi' | 'sla' | 'log'

function PetugasContent() {
	const router = useRouter()
	const searchParams = useSearchParams()
	const rawTab = searchParams.get('tab')

	const activeTab: PetugasTab =
		rawTab === 'sla' ? 'sla' : rawTab === 'log' ? 'log' : 'verifikasi'

	const handleTabSwitch = (nextTab: PetugasTab) => {
		router.push(`/petugas?tab=${nextTab}`)
	}

	return (
		<div className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-8 lg:px-20">
			{activeTab === 'sla' ? (
				<SLA tabSwitch={handleTabSwitch} />
			) : activeTab === 'log' ? (
				<Log />
			) : (
				<Verifikasi />
			)}
		</div>
	)
}

export default function Petugas() {
	return (
		<Suspense fallback={null}>
			<PetugasContent />
		</Suspense>
	)
}
