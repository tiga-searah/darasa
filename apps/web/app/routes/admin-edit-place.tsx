import {
	AlertCircle,
	ArrowLeft,
	Camera,
	CheckCircle2,
	ExternalLink,
	Lock,
	Save,
	Trash2,
} from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import {
	AddPlaceLocationSection,
	type PlaceLocationErrors,
} from "~/components/contribute/add-place-location-section";
import { AddPlaceLivePreview } from "~/components/contribute/add-place-preview";
import {
	parseOpeningHoursValue,
	parsePriceRangeValue,
	toEditableOpeningHours,
	toEditablePriceRange,
} from "~/components/contribute/add-place-validation";
import { PhotoUploadDropzone } from "~/components/contribute/photo-upload-dropzone";
import {
	OpeningHoursField,
	PriceRangeField,
} from "~/components/place-schedule-price-fields";
import { Button } from "~/components/ui/button";
import { Image } from "~/components/ui/image";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "~/components/ui/select";
import { Textarea } from "~/components/ui/textarea";
import { VerificationBadge } from "~/components/verification-badge";
import { WhatsappInputField } from "~/components/whatsapp-input-field";
import { useDarasa } from "~/context/darasa-store";
import { BATANG_DISTRICTS, PLACE_CATEGORIES } from "~/data/batang-places";
import { readImageFiles } from "~/data/contribute";
import { api } from "~/lib/api-client";
import { mapApiPlaceDetail } from "~/lib/api-mappers";
import { getErrorMessage } from "~/lib/error-messages";
import type { BatangDistrict, PlaceCategory } from "~/lib/types";
import { cn } from "~/lib/utils";
import {
	formatWhatsappAfter62,
	toStoredWhatsappNumber,
	validateWhatsappNumber,
} from "~/lib/whatsapp";
import type { Route } from "./+types/admin-edit-place";

export function meta(_args: Route.MetaArgs) {
	return [
		{ title: "Admin | Darasa" },
		{
			name: "description",
			content:
				"Ubah seluruh informasi tempat kuliner dan kelola galeri fotonya sebagai administrator Darasa.",
		},
	];
}

export default function AdminEditPlacePage() {
	const { slug = "" } = useParams();
	const {
		hydrated,
		currentUser,
		places,
		adminUpdatePlace,
		addPlacePhoto,
		deletePlacePhoto,
		upsertPlace,
	} = useDarasa();

	const place = places.find((p) => p.slug === slug || p.id === slug);
	const initializedPlaceIdRef = useRef<string | null>(null);
	const [detailLoading, setDetailLoading] = useState(false);

	const [name, setName] = useState("");
	const [category, setCategory] = useState<PlaceCategory>("Makanan berat");
	const [district, setDistrict] = useState<BatangDistrict>("Batang Kota");
	const [address, setAddress] = useState("");
	const [lat, setLat] = useState("");
	const [lng, setLng] = useState("");
	const [geoMessage, setGeoMessage] = useState<string | null>(null);
	const [mapsLinkInput, setMapsLinkInput] = useState("");
	const [locationErrors, setLocationErrors] = useState<PlaceLocationErrors>({});
	const [openingHours, setOpeningHours] = useState("");
	const [hoursError, setHoursError] = useState<string | null>(null);
	const [priceRange, setPriceRange] = useState("");
	const [priceError, setPriceError] = useState<string | null>(null);
	const [phoneSuffix, setPhoneSuffix] = useState("");
	const [phoneError, setPhoneError] = useState<string | null>(null);
	const [description, setDescription] = useState("");
	const [status, setStatus] = useState<"published" | "archived">("published");
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
	const [photoError, setPhotoError] = useState<string | null>(null);
	const [isSaving, setIsSaving] = useState(false);
	const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);
	const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

	const nameId = useId();
	const distId = useId();
	const statusId = useId();
	const addrId = useId();
	const hoursId = useId();
	const priceId = useId();
	const phoneId = useId();
	const descId = useId();
	const photoInputId = useId();

	useEffect(() => {
		if (!place) return;
		if (initializedPlaceIdRef.current === place.id) return;
		initializedPlaceIdRef.current = place.id;
		setName(place.name);
		setCategory(place.category);
		setDistrict(place.district);
		setAddress(place.address);
		setLat(String(place.lat));
		setLng(String(place.lng));
		setGeoMessage(null);
		setMapsLinkInput("");
		setLocationErrors({});
		setOpeningHours(toEditableOpeningHours(place.openingHours));
		setHoursError(null);
		setPriceRange(toEditablePriceRange(place.priceRange));
		setPriceError(null);
		setPhoneSuffix(formatWhatsappAfter62(place.phone ?? ""));
		setPhoneError(null);
		setDescription(place.description);
		setStatus(place.status ?? "published");
		setErrorMsg(null);
		setNoticeMsg(null);
		setPhotoError(null);
	}, [place]);

	useEffect(() => {
		if (!hydrated || currentUser.role !== "admin" || !slug) return;
		if (place && place.photoItems !== undefined) return;
		let cancelled = false;
		if (!place) setDetailLoading(true);
		api.places
			.detail(place?.slug ?? slug)
			.then((res) => {
				if (cancelled) return;
				upsertPlace(mapApiPlaceDetail(res.data, place?.reviews));
			})
			.catch(() => {})
			.finally(() => {
				if (!cancelled) setDetailLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [hydrated, currentUser.role, slug, place, upsertPlace]);

	if (!hydrated || (currentUser.role === "admin" && !place && detailLoading)) {
		return (
			<section
				aria-busy="true"
				aria-label="Memuat editor tempat"
				className="space-y-8 pb-10"
			>
				<div className="space-y-2 border-b border-border pb-6">
					<div className="h-5 w-48 rounded-[6px] bg-muted" />
					<div className="h-8 w-72 max-w-full rounded-[6px] bg-muted" />
				</div>
				<div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
					<div className="lg:col-span-7 h-130 rounded-lg bg-muted" />
					<div className="lg:col-span-5 h-95 rounded-lg bg-muted" />
				</div>
			</section>
		);
	}

	if (currentUser.role !== "admin") {
		return (
			<div className="space-y-6 pb-10">
				<header className="space-y-1 border-b border-border pb-5">
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						Halaman Khusus Administrator Kurasi
					</h1>
					<p className="max-w-2xl text-sm text-muted-foreground">
						Hanya akun administrator yang dapat mengubah informasi dan galeri
						foto tempat secara langsung.
					</p>
				</header>

				<section className="max-w-2xl space-y-5 pt-2">
					<div className="flex items-start gap-3.5">
						<span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-secondary-red/30 bg-red-soft text-red-text">
							<Lock className="size-5" aria-hidden="true" />
						</span>
						<div className="space-y-1">
							<h2 className="text-base font-semibold text-foreground">
								Akses Administrator Diperlukan
							</h2>
							<p className="text-sm text-muted-foreground">
								Masuk menggunakan akun administrator untuk membuka halaman edit
								tempat ini.
							</p>
						</div>
					</div>
					<Button asChild>
						<Link
							to={`/login?redirect=${encodeURIComponent(`/admin/places/${slug}/edit`)}`}
						>
							Masuk sebagai Administrator
						</Link>
					</Button>
				</section>
			</div>
		);
	}

	if (!place) {
		return (
			<div className="space-y-6 pb-10">
				<header className="space-y-2 border-b border-border pb-5">
					<div>
						<Link
							to="/admin?tab=places"
							className="inline-flex min-h-11 items-center gap-2.5 rounded-[6px] text-base font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
							<span>Kembali</span>
						</Link>
					</div>
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						Tempat Tidak Ditemukan
					</h1>
				</header>

				<p className="max-w-xl text-sm text-muted-foreground">
					Data tempat kuliner tersebut tidak tersedia atau belum dimuat.
				</p>
				<Button asChild size="lg" className="text-base">
					<Link to="/admin?tab=places">
						<ArrowLeft className="size-5" aria-hidden="true" />
						Kembali
					</Link>
				</Button>
			</div>
		);
	}

	const photoItems = place.photoItems ?? [];

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		if (isSaving) return;
		setErrorMsg(null);
		setNoticeMsg(null);

		if (name.trim().length < 2) {
			setErrorMsg("Nama tempat minimal 2 karakter.");
			return;
		}
		const parsedLat = Number(lat);
		const parsedLng = Number(lng);
		if (
			!lat.trim() ||
			!lng.trim() ||
			!Number.isFinite(parsedLat) ||
			!Number.isFinite(parsedLng)
		) {
			setLocationErrors({
				...(!lat.trim() || !Number.isFinite(parsedLat)
					? { lat: "Latitude harus berupa angka yang valid." }
					: {}),
				...(!lng.trim() || !Number.isFinite(parsedLng)
					? { lng: "Longitude harus berupa angka yang valid." }
					: {}),
			});
			setErrorMsg("Koordinat lintang dan bujur harus berupa angka yang valid.");
			return;
		}
		setLocationErrors({});

		let formattedHours = place.openingHours;
		if (openingHours.trim()) {
			const hoursCheck = parseOpeningHoursValue(openingHours);
			if (hoursCheck.error) {
				setHoursError(hoursCheck.error);
				setErrorMsg(hoursCheck.error);
				return;
			}
			formattedHours = hoursCheck.formatted;
		}

		let formattedPrice = place.priceRange;
		if (priceRange.trim()) {
			const priceCheck = parsePriceRangeValue(priceRange);
			if (priceCheck.error) {
				setPriceError(priceCheck.error);
				setErrorMsg(priceCheck.error);
				return;
			}
			formattedPrice = priceCheck.formatted;
		}

		const storedPhone = toStoredWhatsappNumber(phoneSuffix);
		if (storedPhone) {
			const waCheck = validateWhatsappNumber(storedPhone);
			if (!waCheck.valid) {
				const msg =
					waCheck.error ?? "Masukkan nomor WhatsApp aktif yang valid.";
				setPhoneError(msg);
				setErrorMsg(msg);
				return;
			}
		}

		setIsSaving(true);
		try {
			await adminUpdatePlace(place.id, {
				name: name.trim(),
				category,
				district,
				address: address.trim(),
				lat: parsedLat,
				lng: parsedLng,
				openingHours: formattedHours,
				priceRange: formattedPrice,
				phone: storedPhone,
				description: description.trim(),
				status,
			});
			setNoticeMsg("Perubahan informasi tempat berhasil disimpan.");
		} catch (err) {
			setErrorMsg(
				getErrorMessage(err, "Gagal menyimpan perubahan informasi tempat."),
			);
		} finally {
			setIsSaving(false);
		}
	};

	const handleAddPhotos = async (files: FileList | File[] | null) => {
		if (!files || files.length === 0 || isUploadingPhoto) return;
		const { urls, error } = await readImageFiles(files);
		if (error) {
			setPhotoError(error);
			return;
		}
		setIsUploadingPhoto(true);
		setPhotoError(null);
		try {
			for (const url of urls) {
				await addPlacePhoto(place.id, url);
			}
		} catch (err) {
			setPhotoError(getErrorMessage(err, "Gagal mengunggah foto baru."));
		} finally {
			setIsUploadingPhoto(false);
		}
	};

	const handleRemovePhoto = async (photoId: string) => {
		if (photoBusyId) return;
		setPhotoBusyId(photoId);
		setPhotoError(null);
		try {
			await deletePlacePhoto(place.id, photoId);
		} catch (err) {
			setPhotoError(getErrorMessage(err, "Gagal menghapus foto tempat."));
		} finally {
			setPhotoBusyId(null);
		}
	};

	return (
		<div className="space-y-6 pb-8">
			<header className="space-y-2 border-b border-border pb-5">
				<div>
					<Link
						to="/admin?tab=places"
						className="inline-flex min-h-11 items-center gap-2.5 rounded-[6px] text-base font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
						<span>Kembali</span>
					</Link>
				</div>

				<div className="flex flex-wrap items-start justify-between gap-4">
					<div className="space-y-1.5">
						<div className="flex flex-wrap items-center gap-2.5">
							<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
								Edit Info: {place.name}
							</h1>
							<VerificationBadge status={place.verificationStatus} />
						</div>
						<p className="max-w-2xl text-sm text-muted-foreground">
							Perbarui informasi kuliner, lokasi peta, dan galeri foto secara
							langsung sebagai administrator.
						</p>
					</div>

					<Button asChild variant="outline" className="w-full sm:w-auto">
						<Link to={`/places/${place.slug}`}>
							<ExternalLink className="size-4" aria-hidden="true" />
							Lihat Halaman Tempat
						</Link>
					</Button>
				</div>
			</header>

			<form
				onSubmit={handleSubmit}
				noValidate
				className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-8"
			>
				<div className="lg:col-span-7 lg:col-start-1 lg:row-start-1 space-y-8">
					<section
						aria-labelledby="admin-edit-place-form-heading"
						className="space-y-5"
					>
						<div className="space-y-0.5">
							<h2
								id="admin-edit-place-form-heading"
								className="text-base font-bold text-foreground"
							>
								Detail Tempat Kuliner
							</h2>
							<p className="text-xs text-muted-foreground">
								Perubahan akan langsung memperbarui data tempat publik.
							</p>
						</div>

						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<div className="sm:col-span-2 space-y-1.5">
								<Label htmlFor={nameId}>
									Nama tempat kuliner <span className="text-red-text">*</span>
								</Label>
								<Input
									id={nameId}
									required
									maxLength={120}
									value={name}
									onChange={(e) => setName(e.target.value)}
									placeholder="Contoh: Warung Soto Ayam Bu Karmini"
								/>
							</div>

							<fieldset className="sm:col-span-2 space-y-2 border-0 p-0 m-0">
								<legend className="text-sm font-medium text-foreground">
									Kategori <span className="text-red-text">*</span>
								</legend>
								<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
									{PLACE_CATEGORIES.map((cat) => {
										const active = category === cat;
										return (
											<button
												key={cat}
												type="button"
												aria-pressed={active}
												onClick={() => setCategory(cat)}
												className={cn(
													"min-h-11 rounded-md border px-3 py-2 text-xs sm:text-sm font-medium transition-colors",
													active
														? "border-primary bg-primary-soft text-primary-hover font-semibold"
														: "border-border bg-background text-foreground hover:border-card-hover-border",
												)}
											>
												{cat}
											</button>
										);
									})}
								</div>
							</fieldset>

							<div className="space-y-1.5">
								<Label htmlFor={distId}>
									Kawasan Batang <span className="text-red-text">*</span>
								</Label>
								<Select
									value={district}
									onValueChange={(val) => setDistrict(val as BatangDistrict)}
								>
									<SelectTrigger id={distId}>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{BATANG_DISTRICTS.map((d) => (
											<SelectItem key={d} value={d}>
												{d}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>

							<div className="space-y-1.5">
								<Label htmlFor={addrId}>Alamat atau patokan</Label>
								<Input
									id={addrId}
									maxLength={250}
									value={address}
									onChange={(e) => setAddress(e.target.value)}
									placeholder="Contoh: Sebelah barat Pasar Limpung"
								/>
							</div>
						</div>
					</section>

					<section
						aria-labelledby="admin-edit-place-ops-heading"
						className="space-y-5"
					>
						<div className="space-y-0.5">
							<h2
								id="admin-edit-place-ops-heading"
								className="text-base font-bold text-foreground"
							>
								Jam Operasional, Harga, Deskripsi &amp; Foto
							</h2>
							<p className="text-xs text-muted-foreground">
								Ketik angka jam dan nominal harga langsung (pemisah dan format
								otomatis rapi), lalu perbarui kontak, deskripsi, dan galeri
								foto.
							</p>
						</div>

						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<OpeningHoursField
								id={hoursId}
								showPresets
								value={openingHours}
								error={hoursError}
								onChange={(nextValue, nextError) => {
									setOpeningHours(nextValue);
									setHoursError(nextError ?? null);
								}}
								onBlurError={setHoursError}
							/>

							<PriceRangeField
								id={priceId}
								showPresets
								value={priceRange}
								error={priceError}
								onChange={(nextValue) => {
									setPriceRange(nextValue);
									setPriceError(null);
								}}
								onBlurError={setPriceError}
							/>

							<WhatsappInputField
								id={phoneId}
								label="Nomor Kontak / WhatsApp"
								value={phoneSuffix}
								error={phoneError}
								onChange={(formatted, typingErr) => {
									setPhoneSuffix(formatted);
									setPhoneError(typingErr);
								}}
								onBlurError={setPhoneError}
							/>

							<div className="space-y-1.5">
								<Label htmlFor={statusId}>Status Publikasi</Label>
								<Select
									value={status}
									onValueChange={(val) =>
										setStatus(val as "published" | "archived")
									}
								>
									<SelectTrigger id={statusId}>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="published">Published (Aktif)</SelectItem>
										<SelectItem value="archived">
											Archived (Diarsipkan)
										</SelectItem>
									</SelectContent>
								</Select>
							</div>
						</div>

						<div className="space-y-1.5">
							<div className="flex items-baseline justify-between gap-2">
								<Label htmlFor={descId}>Deskripsi</Label>
								<span className="text-xs tabular-nums text-muted-foreground">
									{description.trim().length} / 500 karakter
								</span>
							</div>
							<Textarea
								id={descId}
								rows={3}
								maxLength={500}
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="Ceritakan menu andalan, porsi, atau suasana warung..."
							/>
						</div>

						<div className="space-y-2.5">
							<Label htmlFor={photoInputId}>
								Galeri foto tempat ({photoItems.length})
							</Label>
							<PhotoUploadDropzone
								id={photoInputId}
								icon={Camera}
								title={
									isUploadingPhoto
										? "Mengunggah foto..."
										: "Pilih atau seret foto ke sini"
								}
								subtitle="Format JPG, PNG, atau WebP (maks. 5 MB)"
								multiple
								className="min-h-19"
								onFilesSelected={handleAddPhotos}
							/>
							{photoError ? (
								<div
									role="alert"
									className="flex items-start gap-2.5 rounded-md border border-secondary-red/40 bg-red-soft px-3.5 py-2.5 text-xs font-medium text-red-text"
								>
									<AlertCircle
										className="mt-0.5 size-4 shrink-0"
										aria-hidden="true"
									/>
									<span>{photoError}</span>
								</div>
							) : null}

							{photoItems.length > 0 ? (
								<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 pt-1">
									{photoItems.map((item, idx) => (
										<div key={item.id} className="relative">
											<Image
												src={item.url}
												alt={`Foto ${idx + 1} ${place.name}`}
												width={240}
												height={150}
												className="aspect-16/10 w-full rounded-[10px] border border-border bg-muted object-cover"
											/>
											<button
												type="button"
												disabled={photoBusyId === item.id}
												onClick={() => handleRemovePhoto(item.id)}
												aria-label={`Hapus foto ${idx + 1}`}
												className="absolute right-1.5 top-1.5 inline-flex size-8 items-center justify-center rounded-full border border-border bg-card/95 text-red-text shadow-xs hover:bg-red-soft disabled:opacity-50"
											>
												<Trash2 className="size-3.5" aria-hidden="true" />
											</button>
										</div>
									))}
								</div>
							) : (
								<p className="text-xs text-muted-foreground">
									Belum ada foto terunggah untuk tempat ini.
								</p>
							)}
						</div>
					</section>
				</div>

				<div className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 space-y-8">
					<AddPlaceLocationSection
						draft={{ district, lat, lng }}
						errors={locationErrors}
						geoMessage={geoMessage}
						mapsLinkInput={mapsLinkInput}
						defaultMapTab="gmaps"
						onGeoMessageChange={setGeoMessage}
						onMapsLinkInputChange={setMapsLinkInput}
						onChangeDraft={(updater) => {
							const next = updater({ district, lat, lng });
							setLat(next.lat);
							setLng(next.lng);
							setLocationErrors({});
						}}
					/>

					<AddPlaceLivePreview
						draft={{
							name,
							category,
							district,
							address,
							openingHours,
							priceRange,
							description,
							photoPreview: photoItems[0]?.url ?? place.photos[0] ?? "",
							verificationStatus: place.verificationStatus,
							averageRating: place.averageRating,
							reviewCount: place.reviewCount,
							status,
						}}
					/>
				</div>

				<div className="lg:col-span-7 lg:col-start-1 lg:row-start-2 lg:self-start space-y-4">
					{noticeMsg ? (
						<div
							role="status"
							className="flex items-start gap-2.5 rounded-md border border-primary/30 bg-primary-soft px-3.5 py-3 text-xs font-semibold text-primary-hover"
						>
							<CheckCircle2
								className="mt-0.5 size-4 shrink-0"
								aria-hidden="true"
							/>
							<span>{noticeMsg}</span>
						</div>
					) : null}

					{errorMsg ? (
						<div
							role="alert"
							className="flex items-start gap-2.5 rounded-md border border-secondary-red/40 bg-red-soft px-3.5 py-3 text-xs font-medium text-red-text"
						>
							<AlertCircle
								className="mt-0.5 size-4 shrink-0"
								aria-hidden="true"
							/>
							<span>{errorMsg}</span>
						</div>
					) : null}

					<div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
						<Button asChild variant="ghost" className="w-full sm:w-auto">
							<Link to="/admin?tab=places">Batal</Link>
						</Button>
						<Button
							type="submit"
							size="lg"
							className="w-full sm:w-auto"
							disabled={isSaving}
						>
							<Save className="size-4" aria-hidden="true" />
							{isSaving ? "Menyimpan..." : "Simpan Perubahan"}
						</Button>
					</div>
				</div>
			</form>
		</div>
	);
}
