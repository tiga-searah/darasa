import { Camera, Save, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useId, useState } from "react";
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
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "~/components/ui/dialog";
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
import { WhatsappInputField } from "~/components/whatsapp-input-field";
import type { PlaceWithMetrics } from "~/context/darasa-store";
import { BATANG_DISTRICTS, PLACE_CATEGORIES } from "~/data/batang-places";
import { readImageFiles } from "~/data/contribute";
import { ApiClientError, api } from "~/lib/api-client";
import { mapApiPlaceDetail } from "~/lib/api-mappers";
import type { BatangDistrict, PlaceCategory } from "~/lib/types";
import {
	formatWhatsappAfter62,
	toStoredWhatsappNumber,
	validateWhatsappNumber,
} from "~/lib/whatsapp";

interface AdminEditPlaceDialogProps {
	place: PlaceWithMetrics | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSave: (
		placeId: string,
		updates: {
			name: string;
			category: PlaceCategory;
			district: BatangDistrict;
			address: string;
			lat: number;
			lng: number;
			openingHours: string;
			priceRange: string;
			phone: string;
			description: string;
			status: "published" | "archived";
		},
	) => Promise<void>;
	onAddPhoto: (placeId: string, photoUrl: string) => Promise<void>;
	onDeletePhoto: (placeId: string, photoId: string) => Promise<void>;
	onUpsertPlace: (place: PlaceWithMetrics) => void;
}

export function AdminEditPlaceDialog({
	place,
	open,
	onOpenChange,
	onSave,
	onAddPhoto,
	onDeletePhoto,
	onUpsertPlace,
}: AdminEditPlaceDialogProps) {
	const [name, setName] = useState("");
	const [category, setCategory] = useState<PlaceCategory>("Makanan berat");
	const [district, setDistrict] = useState<BatangDistrict>("Batang Kota");
	const [address, setAddress] = useState("");
	const [lat, setLat] = useState("");
	const [lng, setLng] = useState("");
	const [openingHours, setOpeningHours] = useState("");
	const [hoursError, setHoursError] = useState<string | null>(null);
	const [priceRange, setPriceRange] = useState("");
	const [priceError, setPriceError] = useState<string | null>(null);
	const [phoneSuffix, setPhoneSuffix] = useState("");
	const [phoneError, setPhoneError] = useState<string | null>(null);
	const [description, setDescription] = useState("");
	const [status, setStatus] = useState<"published" | "archived">("published");
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [photoError, setPhotoError] = useState<string | null>(null);
	const [isSaving, setIsSaving] = useState(false);
	const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);
	const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

	const nameId = useId();
	const catId = useId();
	const distId = useId();
	const statusId = useId();
	const addrId = useId();
	const latId = useId();
	const lngId = useId();
	const hoursId = useId();
	const priceId = useId();
	const phoneId = useId();
	const descId = useId();
	const photoInputId = useId();

	useEffect(() => {
		if (!open || !place) return;
		setName(place.name);
		setCategory(place.category);
		setDistrict(place.district);
		setAddress(place.address);
		setLat(String(place.lat));
		setLng(String(place.lng));
		setOpeningHours(toEditableOpeningHours(place.openingHours));
		setHoursError(null);
		setPriceRange(toEditablePriceRange(place.priceRange));
		setPriceError(null);
		setPhoneSuffix(formatWhatsappAfter62(place.phone ?? ""));
		setPhoneError(null);
		setDescription(place.description);
		setStatus(place.status ?? "published");
		setErrorMsg(null);
		setPhotoError(null);
	}, [open, place]);

	useEffect(() => {
		if (!open || !place?.slug) return;
		if (place.photoItems !== undefined) return;
		let cancelled = false;
		api.places
			.detail(place.slug)
			.then((res) => {
				if (cancelled) return;
				onUpsertPlace(mapApiPlaceDetail(res.data, place.reviews));
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [open, place, onUpsertPlace]);

	if (!place) return null;

	const photoItems = place.photoItems ?? [];

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		if (isSaving) return;

		if (name.trim().length < 2) {
			setErrorMsg("Nama tempat minimal 2 karakter.");
			return;
		}
		const parsedLat = Number(lat);
		const parsedLng = Number(lng);
		if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
			setErrorMsg("Koordinat lintang dan bujur harus berupa angka yang valid.");
			return;
		}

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
		setErrorMsg(null);
		try {
			await onSave(place.id, {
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
			onOpenChange(false);
		} catch (err) {
			setErrorMsg(
				err instanceof ApiClientError
					? err.message
					: "Gagal menyimpan perubahan informasi tempat.",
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
				await onAddPhoto(place.id, url);
			}
		} catch (err) {
			setPhotoError(
				err instanceof ApiClientError
					? err.message
					: "Gagal mengunggah foto baru.",
			);
		} finally {
			setIsUploadingPhoto(false);
		}
	};

	const handleRemovePhoto = async (photoId: string) => {
		if (photoBusyId) return;
		setPhotoBusyId(photoId);
		setPhotoError(null);
		try {
			await onDeletePhoto(place.id, photoId);
		} catch (err) {
			setPhotoError(
				err instanceof ApiClientError
					? err.message
					: "Gagal menghapus foto tempat.",
			);
		} finally {
			setPhotoBusyId(null);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
				<DialogHeader>
					<DialogTitle>Edit Info Tempat (Admin)</DialogTitle>
					<DialogDescription>
						Admin dapat mengubah seluruh informasi tempat kuliner dan mengelola
						galeri fotonya secara langsung.
					</DialogDescription>
				</DialogHeader>

				{errorMsg ? (
					<div
						role="alert"
						className="rounded-[8px] border border-secondary-red/40 bg-red-soft px-3.5 py-2.5 text-xs font-medium text-red-text"
					>
						{errorMsg}
					</div>
				) : null}

				<form onSubmit={handleSubmit} noValidate className="space-y-4">
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<div className="sm:col-span-2 space-y-1.5">
							<Label htmlFor={nameId}>Nama Tempat</Label>
							<Input
								id={nameId}
								required
								value={name}
								onChange={(e) => setName(e.target.value)}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor={catId}>Kategori</Label>
							<Select
								value={category}
								onValueChange={(val) => setCategory(val as PlaceCategory)}
							>
								<SelectTrigger id={catId}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{PLACE_CATEGORIES.map((c) => (
										<SelectItem key={c} value={c}>
											{c}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor={distId}>Kawasan</Label>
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

						<div className="sm:col-span-2 space-y-1.5">
							<Label htmlFor={addrId}>Alamat</Label>
							<Input
								id={addrId}
								value={address}
								onChange={(e) => setAddress(e.target.value)}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor={latId}>Latitude</Label>
							<Input
								id={latId}
								type="number"
								step="any"
								value={lat}
								onChange={(e) => setLat(e.target.value)}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor={lngId}>Longitude</Label>
							<Input
								id={lngId}
								type="number"
								step="any"
								value={lng}
								onChange={(e) => setLng(e.target.value)}
							/>
						</div>

						<OpeningHoursField
							id={hoursId}
							label="Jam Buka"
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
							label="Kisaran Harga"
							value={priceRange}
							error={priceError}
							onChange={(nextValue) => {
								setPriceRange(nextValue);
								setPriceError(null);
							}}
							onBlurError={setPriceError}
						/>

						<div className="space-y-1.5">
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
						</div>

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

						<div className="sm:col-span-2 space-y-1.5">
							<Label htmlFor={descId}>Deskripsi</Label>
							<Textarea
								id={descId}
								rows={3}
								value={description}
								onChange={(e) => setDescription(e.target.value)}
							/>
						</div>
					</div>

					<div className="space-y-2.5 border-t border-border pt-4">
						<Label htmlFor={photoInputId}>
							Kelola Foto Tempat ({photoItems.length})
						</Label>
						{photoError ? (
							<p role="alert" className="text-xs font-medium text-red-text">
								{photoError}
							</p>
						) : null}

						{photoItems.length > 0 ? (
							<div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
								{photoItems.map((item, idx) => (
									<div key={item.id} className="relative">
										<img
											src={item.url}
											alt={`Foto ${idx + 1} ${place.name}`}
											width={160}
											height={100}
											className="aspect-[16/10] w-full rounded-[8px] border border-border object-cover bg-muted"
										/>
										<button
											type="button"
											disabled={photoBusyId === item.id}
											onClick={() => handleRemovePhoto(item.id)}
											aria-label={`Hapus foto ${idx + 1}`}
											className="absolute right-1 top-1 inline-flex size-8 items-center justify-center rounded-full border border-border bg-card/95 text-red-text shadow-xs hover:bg-red-soft disabled:opacity-50"
										>
											<Trash2 className="size-3.5" aria-hidden="true" />
										</button>
									</div>
								))}
							</div>
						) : null}

						<PhotoUploadDropzone
							id={photoInputId}
							icon={Camera}
							title={
								isUploadingPhoto ? "Mengunggah foto..." : "Tambah foto baru"
							}
							subtitle="Format JPG, PNG, atau WebP (maks. 5 MB)"
							multiple
							className="min-h-[76px]"
							onFilesSelected={handleAddPhotos}
						/>
					</div>

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
						>
							Batal
						</Button>
						<Button type="submit" disabled={isSaving}>
							<Save className="size-4" aria-hidden="true" />
							{isSaving ? "Menyimpan..." : "Simpan Perubahan"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
