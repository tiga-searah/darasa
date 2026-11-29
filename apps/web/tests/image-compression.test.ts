import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readCompressedImageFiles } from "../app/data/contribute";
import {
	calculateResizedDimensions,
	DEFAULT_IMAGE_QUALITY,
	DEFAULT_MAX_IMAGE_DIMENSION,
	estimateDataUrlBytes,
	isSupportedRasterImageFile,
} from "../app/lib/image-compression";

describe("image-compression helpers", () => {
	it("uses high-quality compression defaults to avoid visual blur", () => {
		assert.equal(DEFAULT_MAX_IMAGE_DIMENSION, 2048);
		assert.equal(DEFAULT_IMAGE_QUALITY >= 0.9, true);
	});

	it("preserves dimensions when image is already within maxDimension", () => {
		assert.deepEqual(calculateResizedDimensions(1200, 900, 2048), {
			width: 1200,
			height: 900,
			resized: false,
		});
	});

	it("scales landscape and portrait dimensions proportionally", () => {
		assert.deepEqual(calculateResizedDimensions(4000, 3000, 2048), {
			width: 2048,
			height: 1536,
			resized: true,
		});
		assert.deepEqual(calculateResizedDimensions(2048, 4096, 2048), {
			width: 1024,
			height: 2048,
			resized: true,
		});
	});

	it("estimates decoded byte size from base64 data URLs", () => {
		const raw = new Uint8Array([1, 2, 3, 4, 5]);
		const b64 = Buffer.from(raw).toString("base64");
		assert.equal(estimateDataUrlBytes(`data:image/webp;base64,${b64}`), 5);
		assert.equal(estimateDataUrlBytes("not-a-data-url"), 0);
	});

	it("accepts raster image MIMEs and rejects SVG or non-images", () => {
		assert.equal(isSupportedRasterImageFile({ type: "image/jpeg" }), true);
		assert.equal(isSupportedRasterImageFile({ type: "image/png" }), true);
		assert.equal(isSupportedRasterImageFile({ type: "image/webp" }), true);
		assert.equal(isSupportedRasterImageFile({ type: "image/svg+xml" }), false);
		assert.equal(
			isSupportedRasterImageFile({ type: "application/pdf" }),
			false,
		);
	});

	it("returns clear validation error for unsupported or oversized files", async () => {
		const pdfFile = new File(["%PDF-1.4"], "menu.pdf", {
			type: "application/pdf",
		});
		const invalid = await readCompressedImageFiles([pdfFile]);
		assert.equal(invalid.urls.length, 0);
		assert.ok(invalid.error?.includes("bukan gambar raster"));

		const svgFile = new File(["<svg></svg>"], "logo.svg", {
			type: "image/svg+xml",
		});
		const svgRes = await readCompressedImageFiles([svgFile]);
		assert.equal(svgRes.urls.length, 0);
		assert.ok(svgRes.error?.includes("bukan gambar raster"));

		const bigFile = new File([new Uint8Array(1024)], "huge.jpg", {
			type: "image/jpeg",
		});
		const tooBig = await readCompressedImageFiles([bigFile], {
			maxRawBytes: 512,
		});
		assert.equal(tooBig.urls.length, 0);
		assert.ok(tooBig.error?.includes("melebihi"));
	});
});
