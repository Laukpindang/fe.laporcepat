const TIME_ZONE = 'Asia/Jakarta'

/** Contoh: 19 Okt 2026 */
export function formatTanggal(iso: string): string {
	return new Date(iso).toLocaleDateString('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: TIME_ZONE
	})
}

/** Contoh: 19 Okt 2026, 08.14 */
export function formatWaktu(iso: string): string {
	return new Date(iso).toLocaleString('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
		timeZone: TIME_ZONE
	})
}

/** Tanggal hari ini (WIB) dalam format YYYY-MM-DD untuk input type="date" */
export function hariIniYmd(): string {
	return new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
}
