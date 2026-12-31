import { redirect } from 'next/navigation'
import { getMyProfile } from '@/server/profile'
import { ProfileClient } from './profile-client'

export default async function ProfilePage() {
	const result = await getMyProfile()

	if (!result.success) {
		redirect('/login')
	}

	return (
		<ProfileClient
			initialProfile={result.data.profile}
			districts={result.data.districts}
		/>
	)
}
