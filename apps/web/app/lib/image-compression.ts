export const DEFAULT_MAX_IMAGE_DIMENSION = 2048;
export const DEFAULT_IMAGE_QUALITY = 0.92;
export const DEFAULT_TARGET_IMAGE_BYTES = 2 * 1024 * 1024;
export const DEFAULT_MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024;
export const DEFAULT_MAX_OUTPUT_IMAGE_BYTES = 5 * 1024 * 1024;
const SKIP_REENCODE_UNDER_BYTES = 500 * 1024;
const ACCEPTED_BACKEND_IMAGE_MIMES = new Set([
	"image/jpeg",
	"image/png",
	"image/webp",
]);

export interface CompressImageOptions {
	maxDimension?: number;
	initialQuality?: number;
	targetBytes?: number;
	maxRawBytes?: number;
	maxOutputBytes?: number;
}

export function calculateResizedDimensions(
	width: number,
	height: number,
	maxDimension: number,
): { width: number; height: number; resized: boolean } {
	if (
		!Number.isFinite(width) ||
		!Number.isFinite(height) ||
		width <= 0 ||
		height <= 0
	) {
		return { width: maxDimension, height: maxDimension, resized: false };
	}

	const longest = Math.max(width, height);
	if (longest <= maxDimension) {
		return {
			width: Math.round(width),
			height: Math.round(height),
			resized: false,
		};
	}

	const scale = maxDimension / longest;
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale)),
		resized: true,
	};
}

export function estimateDataUrlBytes(dataUrl: string): number {
	const commaIdx = dataUrl.indexOf(",");
	if (commaIdx === -1) return 0;
	const base64 = dataUrl.slice(commaIdx + 1);
	if (!base64) return 0;
	const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
	return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function isSupportedRasterImageFile(file: Pick<File, "type">): boolean {
	return file.type.startsWith("image/") && file.type !== "image/svg+xml";
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
	return new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result === "string") resolve(reader.result);
			else reject(new Error("Gagal membaca berkas"));
		};
		reader.onerror = () => reject(new Error("Gagal membaca berkas"));
		reader.readAsDataURL(file);
	});
}

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
	return new Promise<HTMLImageElement>((resolve, reject) => {
		const objectUrl = URL.createObjectURL(file);
		const img = new Image();
		img.onload = () => {
			URL.revokeObjectURL(objectUrl);
			resolve(img);
		};
		img.onerror = () => {
			URL.revokeObjectURL(objectUrl);
			reject(new Error("Gagal memuat berkas gambar."));
		};
		img.src = objectUrl;
	});
}

function encodeCanvas(
	canvas: HTMLCanvasElement,
	sourceCanvasDraw: (fillWhite: boolean) => void,
	quality: number,
): string {
	sourceCanvasDraw(false);
	const webp = canvas.toDataURL("image/webp", quality);
	if (webp.startsWith("data:image/webp")) {
		return webp;
	}

	// Fallback to JPEG with white backdrop when browser lacks WebP canvas export.
	sourceCanvasDraw(true);
	const jpeg = canvas.toDataURL("image/jpeg", quality);
	if (jpeg.startsWith("data:image/jpeg")) {
		return jpeg;
	}

	return canvas.toDataURL("image/png");
}

export async function compressImageToDataUrl(
	file: File,
	options: CompressImageOptions = {},
): Promise<string> {
	const maxDimension = options.maxDimension ?? DEFAULT_MAX_IMAGE_DIMENSION;
	const initialQuality = options.initialQuality ?? DEFAULT_IMAGE_QUALITY;
	const targetBytes = options.targetBytes ?? DEFAULT_TARGET_IMAGE_BYTES;
	const maxRawBytes = options.maxRawBytes ?? DEFAULT_MAX_RAW_IMAGE_BYTES;
	const maxOutputBytes =
		options.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_IMAGE_BYTES;

	if (!isSupportedRasterImageFile(file)) {
		throw new Error(
			`Berkas "${file.name}" bukan gambar raster. Pilih JPG, PNG, atau WebP.`,
		);
	}

	if (file.size > maxRawBytes) {
		const maxMb = Math.round(maxRawBytes / (1024 * 1024));
		throw new Error(
			`Ukuran "${file.name}" melebihi ${maxMb} MB. Pilih foto yang lebih ringan.`,
		);
	}

	if (typeof document === "undefined") {
		if (file.size > maxOutputBytes) {
			throw new Error(
				`Ukuran "${file.name}" melebihi 5 MB. Pilih foto yang lebih ringan.`,
			);
		}
		return readFileAsDataUrl(file);
	}

	const img = await loadImageElement(file);
	const naturalWidth = img.naturalWidth || img.width;
	const naturalHeight = img.naturalHeight || img.height;
	const { width, height, resized } = calculateResizedDimensions(
		naturalWidth,
		naturalHeight,
		maxDimension,
	);

	const canReuseOriginal =
		!resized &&
		ACCEPTED_BACKEND_IMAGE_MIMES.has(file.type) &&
		file.size <= SKIP_REENCODE_UNDER_BYTES;
	if (canReuseOriginal) {
		return readFileAsDataUrl(file);
	}

	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	if (!ctx) {
		if (
			file.size > maxOutputBytes ||
			!ACCEPTED_BACKEND_IMAGE_MIMES.has(file.type)
		) {
			throw new Error("Browser tidak mendukung pemrosesan gambar ini.");
		}
		return readFileAsDataUrl(file);
	}

	const drawToCanvas = (fillWhite: boolean) => {
		ctx.clearRect(0, 0, width, height);
		if (fillWhite) {
			ctx.fillStyle = "#ffffff";
			ctx.fillRect(0, 0, width, height);
		}
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(img, 0, 0, width, height);
	};

	const qualitySteps = [initialQuality, 0.88, 0.84].filter(
		(q, idx, arr) => q > 0 && q <= 1 && arr.indexOf(q) === idx,
	);

	let bestDataUrl = "";
	let bestBytes = Number.POSITIVE_INFINITY;

	for (const quality of qualitySteps) {
		const candidate = encodeCanvas(canvas, drawToCanvas, quality);
		const candidateBytes = estimateDataUrlBytes(candidate);
		if (candidateBytes < bestBytes) {
			bestDataUrl = candidate;
			bestBytes = candidateBytes;
		}
		if (candidateBytes <= targetBytes) {
			break;
		}
	}

	if (
		!resized &&
		ACCEPTED_BACKEND_IMAGE_MIMES.has(file.type) &&
		file.size < bestBytes &&
		file.size <= maxOutputBytes
	) {
		return readFileAsDataUrl(file);
	}

	if (!bestDataUrl || bestBytes > maxOutputBytes) {
		throw new Error(
			`Foto "${file.name}" tetap terlalu besar setelah dikompres. Pilih foto lain.`,
		);
	}

	return bestDataUrl;
}
