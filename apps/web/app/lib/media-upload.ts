import { api } from "./api-client";

export type MediaPurpose = "place_photo" | "review_photo" | "claim_document";

export function dataUrlToBlob(dataUrl: string): Blob {
	const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
	if (!match) {
		throw new Error(
			"Format berkas gambar tidak valid. Silakan pilih berkas lain.",
		);
	}
	const mime = match[1];
	const binary = atob(match[2]);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return new Blob([bytes], { type: mime });
}

export async function uploadMedia(input: {
	file?: File;
	dataUrl?: string;
	purpose: MediaPurpose;
}): Promise<{ id: string; url: string }> {
	const blob =
		input.file ?? (input.dataUrl ? dataUrlToBlob(input.dataUrl) : null);
	if (!blob) {
		throw new Error("Berkas unggahan wajib dipilih.");
	}

	const mime = blob.type || "application/octet-stream";
	const { data: upload } = await api.media.requestUpload({
		purpose: input.purpose,
		mime,
		sizeBytes: blob.size,
	});

	const putRes = await fetch(upload.uploadUrl, {
		method: upload.method,
		headers: upload.headers,
		body: blob,
	});
	if (!putRes.ok) {
		throw new Error(`Gagal mengunggah berkas ke server (${putRes.status}).`);
	}

	const { data: committed } = await api.media.commit(upload.id);
	return { id: committed.id, url: committed.url };
}
