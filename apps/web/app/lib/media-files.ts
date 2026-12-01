import {
	ACCEPTED_LEGALITY_MIME_TYPES,
	MAX_IMAGE_FILE_BYTES,
	MAX_LEGALITY_DOC_BYTES,
} from "~/data/contribute";
import {
	type CompressImageOptions,
	compressImageToDataUrl,
	readFileAsDataUrl,
} from "~/lib/image-compression";

export function readImageFiles(
	files: FileList | File[],
): Promise<{ urls: string[]; error: string | null }> {
	const list = Array.from(files);
	if (list.length === 0) {
		return Promise.resolve({ urls: [], error: null });
	}

	const invalidType = list.find((f) => !f.type.startsWith("image/"));
	if (invalidType) {
		return Promise.resolve({
			urls: [],
			error: `Berkas "${invalidType.name}" bukan gambar. Pilih JPG, PNG, atau WebP.`,
		});
	}

	const tooBig = list.find((f) => f.size > MAX_IMAGE_FILE_BYTES);
	if (tooBig) {
		return Promise.resolve({
			urls: [],
			error: `Ukuran "${tooBig.name}" melebihi 5 MB. Pilih foto yang lebih ringan.`,
		});
	}

	return Promise.all(list.map(readFileAsDataUrl))
		.then((urls) => ({ urls, error: null }))
		.catch(() => ({
			urls: [],
			error: "Terjadi kendala saat membaca berkas gambar.",
		}));
}

export async function readCompressedImageFiles(
	files: FileList | File[],
	options?: CompressImageOptions,
): Promise<{ urls: string[]; error: string | null }> {
	const list = Array.from(files);
	if (list.length === 0) {
		return { urls: [], error: null };
	}

	try {
		const urls = await Promise.all(
			list.map((file) => compressImageToDataUrl(file, options)),
		);
		return { urls, error: null };
	} catch (err) {
		return {
			urls: [],
			error:
				err instanceof Error
					? err.message
					: "Terjadi kendala saat memproses berkas gambar.",
		};
	}
}

export async function readLegalityDocumentFile(
	file: File,
): Promise<{ url: string; fileName: string; error: string | null }> {
	const isAcceptedMime = (
		ACCEPTED_LEGALITY_MIME_TYPES as readonly string[]
	).includes(file.type);
	const isAcceptedExt = /\.(pdf|jpe?g|png|webp)$/i.test(file.name);

	if (!isAcceptedMime && !(file.type === "" && isAcceptedExt)) {
		return {
			url: "",
			fileName: "",
			error: `Format "${file.name}" tidak didukung. Unggah surat legalitas berformat PDF, JPG, PNG, atau WebP.`,
		};
	}

	if (file.size > MAX_LEGALITY_DOC_BYTES) {
		return {
			url: "",
			fileName: "",
			error: `Ukuran "${file.name}" melebihi 10 MB. Kompres atau pilih berkas yang lebih ringan.`,
		};
	}

	try {
		const url = await readFileAsDataUrl(file);
		return { url, fileName: file.name, error: null };
	} catch {
		return {
			url: "",
			fileName: "",
			error: "Terjadi kendala saat membaca berkas surat legalitas.",
		};
	}
}
