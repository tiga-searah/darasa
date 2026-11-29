import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	getDefaultStatusMessage,
	getErrorMessage,
	localizeErrorMessage,
} from "../app/lib/error-messages";

describe("error-messages Indonesian localization", () => {
	it("translates known backend English error strings", () => {
		assert.equal(
			localizeErrorMessage("Invalid email or password", 401, "UNAUTHENTICATED"),
			"Email atau kata sandi tidak valid.",
		);
		assert.equal(
			localizeErrorMessage("Email already registered", 409, "CONFLICT"),
			"Alamat email sudah terdaftar.",
		);
		assert.equal(
			localizeErrorMessage("Current password is incorrect", 403, "FORBIDDEN"),
			"Kata sandi saat ini tidak sesuai.",
		);
		assert.equal(
			localizeErrorMessage("Review rate limit exceeded", 429, "RATE_LIMITED"),
			"Batas harian pengiriman ulasan tercapai. Silakan coba lagi besok.",
		);
		assert.equal(
			localizeErrorMessage(
				"An active claim already exists for this place",
				409,
				"CONFLICT",
			),
			"Sudah ada pengajuan klaim yang aktif untuk tempat ini.",
		);
	});

	it("translates pattern-based not found, forbidden, HTTP, and network errors", () => {
		assert.equal(
			localizeErrorMessage("Place not found", 404, "NOT_FOUND"),
			"Tempat kuliner tidak ditemukan.",
		);
		assert.equal(
			localizeErrorMessage("Not allowed to manage this place", 403),
			"Anda tidak memiliki izin untuk mengelola tempat ini.",
		);
		assert.equal(
			localizeErrorMessage("Request failed (500)", 500),
			getDefaultStatusMessage(500),
		);
		assert.equal(
			localizeErrorMessage("Failed to fetch"),
			"Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.",
		);
		assert.equal(
			localizeErrorMessage("Media upload failed (502)"),
			"Gagal mengunggah berkas ke server. Silakan coba lagi.",
		);
	});

	it("preserves already-Indonesian messages unchanged", () => {
		assert.equal(
			localizeErrorMessage("Kata sandi baru minimal 6 karakter.", 422),
			"Kata sandi baru minimal 6 karakter.",
		);
	});

	it("extracts localized message or fallback in getErrorMessage", () => {
		assert.equal(
			getErrorMessage(new Error("Failed to fetch"), "Gagal memuat."),
			"Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.",
		);
		assert.equal(getErrorMessage(null, "Gagal memproses."), "Gagal memproses.");
	});
});
