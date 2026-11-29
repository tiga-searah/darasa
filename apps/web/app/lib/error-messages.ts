const EXACT_ERROR_TRANSLATIONS: Record<string, string> = {
	"invalid email or password": "Email atau kata sandi tidak valid.",
	"this account uses google sign-in":
		"Akun ini terdaftar dengan login Google. Silakan masuk menggunakan Google.",
	"email already registered": "Alamat email sudah terdaftar.",
	"not signed in": "Silakan masuk ke akun terlebih dahulu.",
	"sign in required": "Silakan masuk ke akun terlebih dahulu.",
	"current password is incorrect": "Kata sandi saat ini tidak sesuai.",
	"currentpassword is required to change password":
		"Kata sandi saat ini wajib diisi untuk mengubah kata sandi.",
	"at least one field is required": "Minimal satu kolom harus diisi.",
	"at least one field or note is required":
		"Isi minimal satu perubahan atau catatan.",
	"administrator access required":
		"Tindakan ini hanya dapat dilakukan oleh administrator.",
	"not your upload": "Berkas unggahan bukan milik akun Anda.",
	"upload already committed": "Berkas unggahan sudah diproses sebelumnya.",
	"identity fields require administrator approval":
		"Perubahan nama, kategori, atau lokasi memerlukan persetujuan administrator.",
	"cover photo must belong to this place":
		"Foto sampul harus berasal dari foto tempat ini.",
	"covermediaid must belong to this place":
		"Foto sampul harus berasal dari foto tempat ini.",
	"you have already reviewed this place":
		"Anda sudah pernah mengulas tempat ini.",
	"review rate limit exceeded":
		"Batas harian pengiriman ulasan tercapai. Silakan coba lagi besok.",
	"daily place submission limit reached":
		"Batas harian pengajuan tempat baru tercapai. Silakan coba lagi besok.",
	"cannot edit a removed review":
		"Ulasan yang sudah dihapus tidak dapat diubah.",
	"cannot reply to an unpublished review":
		"Tidak dapat membalas ulasan yang belum diterbitkan.",
	"an active claim already exists for this place":
		"Sudah ada pengajuan klaim yang aktif untuk tempat ini.",
	"you already have a pending claim for this place":
		"Anda sudah mengajukan klaim untuk tempat ini dan masih menunggu tinjauan admin.",
	"this place already has an approved owner":
		"Tempat ini sudah memiliki pemilik yang disetujui admin.",
	"claim is not pending": "Pengajuan klaim ini sudah diproses sebelumnya.",
	"suggestion is not pending":
		"Usulan perubahan ini sudah diproses sebelumnya.",
	"cannot clear owner verification while an approved claim exists":
		"Verifikasi pemilik tidak dapat dihapus selama masih ada klaim yang disetujui.",
	"invalid status transition": "Perubahan status tempat tidak valid.",
	"lat and lng are required for nearby sort":
		"Koordinat lokasi diperlukan untuk mengurutkan berdasarkan jarak terdekat.",
	"invalid input": "Data yang dikirim tidak valid. Periksa kembali isian Anda.",
	"malformed request body": "Format permintaan ke server tidak valid.",
	"internal server error":
		"Terjadi gangguan pada server. Silakan coba lagi nanti.",
	"invalid base64 data url":
		"Format berkas gambar tidak valid. Silakan pilih berkas lain.",
	"either file or dataurl is required": "Berkas unggahan wajib dipilih.",
	unauthorized: "Sesi Anda telah berakhir. Silakan masuk kembali.",
	forbidden: "Anda tidak memiliki izin untuk melakukan tindakan ini.",
	"not found": "Data yang diminta tidak ditemukan.",
	"bad request": "Permintaan tidak valid. Periksa kembali isian Anda.",
	"too many requests":
		"Terlalu banyak permintaan. Silakan tunggu sebentar lalu coba lagi.",
};

const NOT_FOUND_SUBJECTS: Record<string, string> = {
	place: "Tempat kuliner",
	category: "Kategori",
	photo: "Foto",
	review: "Ulasan",
	reply: "Balasan ulasan",
	claim: "Pengajuan klaim",
	suggestion: "Usulan perubahan",
	user: "Pengguna",
	upload: "Berkas unggahan",
	"uploaded object": "Berkas unggahan",
	media: "Berkas media",
	route: "Layanan yang diminta",
};

const FORBIDDEN_ACTIONS: Record<string, string> = {
	"manage this place": "mengelola tempat ini",
	"delete this photo": "menghapus foto ini",
	"edit this review": "mengubah ulasan ini",
	"delete this review": "menghapus ulasan ini",
	"attach one or more media files": "melampirkan berkas media tersebut",
};

const NETWORK_ERROR_PATTERN =
	/\b(failed to fetch|networkerror|network request failed|load failed|internet connection appears to be offline|fetch failed|err_network)\b/i;

/**
 * Maps an HTTP status code to a default Indonesian user-facing error message.
 */
export function getDefaultStatusMessage(status?: number): string {
	if (status === 400 || status === 422) {
		return "Data yang dikirim tidak valid. Periksa kembali isian Anda.";
	}
	if (status === 401) {
		return "Sesi Anda telah berakhir. Silakan masuk kembali.";
	}
	if (status === 403) {
		return "Anda tidak memiliki izin untuk melakukan tindakan ini.";
	}
	if (status === 404) {
		return "Data yang diminta tidak ditemukan.";
	}
	if (status === 409) {
		return "Terjadi konflik data. Silakan muat ulang dan coba lagi.";
	}
	if (status === 429) {
		return "Terlalu banyak permintaan. Silakan tunggu sebentar lalu coba lagi.";
	}
	if (typeof status === "number" && status >= 500) {
		return "Terjadi gangguan pada server. Silakan coba lagi nanti.";
	}
	return "Terjadi kesalahan. Silakan coba lagi.";
}

/**
 * Translates known English backend, network, and upload error strings into Indonesian.
 * Messages that are already in Indonesian pass through unchanged.
 */
export function localizeErrorMessage(
	rawMessage: string | null | undefined,
	status?: number,
	code?: string,
): string {
	const trimmed = typeof rawMessage === "string" ? rawMessage.trim() : "";
	if (!trimmed) {
		return getDefaultStatusMessage(status);
	}

	const normalized = trimmed.toLowerCase();
	const exact = EXACT_ERROR_TRANSLATIONS[normalized];
	if (exact) return exact;

	if (/^media upload failed/i.test(trimmed)) {
		return "Gagal mengunggah berkas ke server. Silakan coba lagi.";
	}

	if (NETWORK_ERROR_PATTERN.test(trimmed)) {
		return "Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.";
	}

	const notFoundMatch = /^(.+?)\s+not found$/i.exec(trimmed);
	if (notFoundMatch) {
		const subjectKey = notFoundMatch[1].trim().toLowerCase();
		const subject = NOT_FOUND_SUBJECTS[subjectKey];
		return subject
			? `${subject} tidak ditemukan.`
			: "Data yang diminta tidak ditemukan.";
	}

	const forbiddenMatch = /^not allowed to (.+)$/i.exec(trimmed);
	if (forbiddenMatch) {
		const actionKey = forbiddenMatch[1].trim().toLowerCase();
		const action = FORBIDDEN_ACTIONS[actionKey];
		return action
			? `Anda tidak memiliki izin untuk ${action}.`
			: "Anda tidak memiliki izin untuk melakukan tindakan ini.";
	}

	const requestFailedMatch = /^request failed \((\d+)\)$/i.exec(trimmed);
	if (requestFailedMatch) {
		const parsedStatus = Number.parseInt(requestFailedMatch[1], 10);
		return getDefaultStatusMessage(
			Number.isFinite(parsedStatus) ? parsedStatus : status,
		);
	}

	if (code === "OAUTH_ONLY_ACCOUNT") {
		return EXACT_ERROR_TRANSLATIONS["this account uses google sign-in"];
	}
	if (code === "RATE_LIMITED" && /limit|exceeded|rate/i.test(trimmed)) {
		return "Batas permintaan tercapai. Silakan coba lagi nanti.";
	}
	if (code === "INTERNAL_ERROR") {
		return getDefaultStatusMessage(500);
	}

	return trimmed;
}

/**
 * Extracts a consistent, Indonesian user-facing error message from an unknown thrown value.
 */
export function getErrorMessage(
	error: unknown,
	fallback = "Terjadi kesalahan. Silakan coba lagi.",
): string {
	if (error && typeof error === "object" && "message" in error) {
		const maybeStatus =
			"status" in error && typeof error.status === "number"
				? error.status
				: undefined;
		const maybeCode =
			"code" in error && typeof error.code === "string"
				? error.code
				: undefined;
		const raw = typeof error.message === "string" ? error.message.trim() : "";
		if (raw) {
			return localizeErrorMessage(raw, maybeStatus, maybeCode);
		}
		if (maybeStatus !== undefined) {
			return getDefaultStatusMessage(maybeStatus);
		}
	}
	if (typeof error === "string" && error.trim()) {
		return localizeErrorMessage(error);
	}
	return fallback;
}
