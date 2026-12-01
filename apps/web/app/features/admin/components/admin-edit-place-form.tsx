import { AlertCircle, Camera, CheckCircle2, Save, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Link } from "react-router";
import { PhotoUploadDropzone } from "~/components/shared/photo-upload-dropzone";
import { AddPlaceLivePreview } from "~/components/shared/place-live-preview";
import { AddPlaceLocationSection } from "~/components/shared/place-location-section";
import {
	OpeningHoursField,
	PriceRangeField,
} from "~/components/shared/place-schedule-price-fields";
import { WhatsappInputField } from "~/components/shared/whatsapp-input-field";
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
import type { PlaceWithMetrics } from "~/context/darasa-types";
import { BATANG_DISTRICTS, PLACE_CATEGORIES } from "~/data/batang-places";
import {
	type AdminEditPlaceFormValues,
	type AdminEditPlaceUpdatePayload,
	toAdminEditPlaceDefaults,
	validateAndBuildAdminPlaceUpdate,
} from "~/features/admin/utils/admin-edit-place-form";
import { getErrorMessage } from "~/lib/error-messages";
import { readImageFiles } from "~/lib/media-files";
import type { BatangDistrict } from "~/lib/types";
import { cn } from "~/lib/utils";

interface AdminEditPlaceFormProps {
	place: PlaceWithMetrics;
	onUpdatePlace: (
		placeId: string,
		updates: AdminEditPlaceUpdatePayload,
	) => Promise<void>;
	onAddPhoto: (placeId: string, photoUrl: string) => Promise<void>;
	onDeletePhoto: (placeId: string, photoId: string) => Promise<void>;
}

export function AdminEditPlaceForm({
	place,
	onUpdatePlace,
	onAddPhoto,
	onDeletePhoto,
}: AdminEditPlaceFormProps) {
	const [geoMessage, setGeoMessage] = useState<string | null>(null);
	const [mapsLinkInput, setMapsLinkInput] = useState("");
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
	const [photoError, setPhotoError] = useState<string | null>(null);
	const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);
	const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

	const defaults = toAdminEditPlaceDefaults(place);
	const {
		control,
		register,
		handleSubmit,
		setValue,
		setError,
		clearErrors,
		formState: { errors, isSubmitting },
	} = useForm<AdminEditPlaceFormValues>({
		defaultValues: defaults,
	});

	const watchedValues = useWatch({ control });
	const currentValues: AdminEditPlaceFormValues = {
		...defaults,
		...watchedValues,
	};

	const nameId = useId();
	const distId = useId();
	const statusId = useId();
	const addrId = useId();
	const hoursId = useId();
	const priceId = useId();
	const phoneId = useId();
	const descId = useId();
	const photoInputId = useId();

	const photoItems = place.photoItems ?? [];

	const onSubmit = handleSubmit(async (values) => {
		setErrorMsg(null);
		setNoticeMsg(null);
		clearErrors();

		const validation = validateAndBuildAdminPlaceUpdate(values, {
			openingHours: place.openingHours,
			priceRange: place.priceRange,
		});

		if (!validation.ok) {
			for (const [field, message] of Object.entries(validation.fieldErrors)) {
				if (message) {
					setError(field as keyof AdminEditPlaceFormValues, {
						type: "manual",
						message,
					});
				}
			}
			setErrorMsg(validation.summaryError);
			return;
		}

		try {
			await onUpdatePlace(place.id, validation.payload);
			setNoticeMsg("Perubahan informasi tempat berhasil disimpan.");
		} catch (err) {
			setErrorMsg(
				getErrorMessage(err, "Gagal menyimpan perubahan informasi tempat."),
			);
		}
	});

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
			await onDeletePhoto(place.id, photoId);
		} catch (err) {
			setPhotoError(getErrorMessage(err, "Gagal menghapus foto tempat."));
		} finally {
			setPhotoBusyId(null);
		}
	};

	return (
		<form
			onSubmit={onSubmit}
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
								aria-invalid={Boolean(errors.name)}
								placeholder="Contoh: Warung Soto Ayam Bu Karmini"
								{...register("name")}
							/>
							{errors.name?.message ? (
								<p role="alert" className="text-xs font-medium text-red-text">
									{errors.name.message}
								</p>
							) : null}
						</div>

						<Controller
							control={control}
							name="category"
							render={({ field }) => (
								<fieldset className="sm:col-span-2 space-y-2 border-0 p-0 m-0">
									<legend className="text-sm font-medium text-foreground">
										Kategori <span className="text-red-text">*</span>
									</legend>
									<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
										{PLACE_CATEGORIES.map((cat) => {
											const active = field.value === cat;
											return (
												<button
													key={cat}
													type="button"
													aria-pressed={active}
													onClick={() => field.onChange(cat)}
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
							)}
						/>

						<div className="space-y-1.5">
							<Label htmlFor={distId}>
								Kawasan Batang <span className="text-red-text">*</span>
							</Label>
							<Controller
								control={control}
								name="district"
								render={({ field }) => (
									<Select
										value={field.value}
										onValueChange={(val) =>
											field.onChange(val as BatangDistrict)
										}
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
								)}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor={addrId}>Alamat atau patokan</Label>
							<Input
								id={addrId}
								maxLength={250}
								placeholder="Contoh: Sebelah barat Pasar Limpung"
								{...register("address")}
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
							otomatis rapi), lalu perbarui kontak, deskripsi, dan galeri foto.
						</p>
					</div>

					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Controller
							control={control}
							name="openingHours"
							render={({ field }) => (
								<OpeningHoursField
									id={hoursId}
									showPresets
									value={field.value}
									error={errors.openingHours?.message ?? null}
									onChange={(nextValue, nextError) => {
										field.onChange(nextValue);
										if (nextError) {
											setError("openingHours", {
												type: "manual",
												message: nextError,
											});
										} else {
											clearErrors("openingHours");
										}
									}}
									onBlurError={(blurErr) => {
										if (blurErr) {
											setError("openingHours", {
												type: "manual",
												message: blurErr,
											});
										} else {
											clearErrors("openingHours");
										}
									}}
								/>
							)}
						/>

						<Controller
							control={control}
							name="priceRange"
							render={({ field }) => (
								<PriceRangeField
									id={priceId}
									showPresets
									value={field.value}
									error={errors.priceRange?.message ?? null}
									onChange={(nextValue) => {
										field.onChange(nextValue);
										clearErrors("priceRange");
									}}
									onBlurError={(blurErr) => {
										if (blurErr) {
											setError("priceRange", {
												type: "manual",
												message: blurErr,
											});
										} else {
											clearErrors("priceRange");
										}
									}}
								/>
							)}
						/>

						<Controller
							control={control}
							name="phoneSuffix"
							render={({ field }) => (
								<WhatsappInputField
									id={phoneId}
									label="Nomor Kontak / WhatsApp"
									value={field.value}
									error={errors.phoneSuffix?.message ?? null}
									onChange={(formatted, typingErr) => {
										field.onChange(formatted);
										if (typingErr) {
											setError("phoneSuffix", {
												type: "manual",
												message: typingErr,
											});
										} else {
											clearErrors("phoneSuffix");
										}
									}}
									onBlurError={(blurErr) => {
										if (blurErr) {
											setError("phoneSuffix", {
												type: "manual",
												message: blurErr,
											});
										} else {
											clearErrors("phoneSuffix");
										}
									}}
								/>
							)}
						/>

						<div className="space-y-1.5">
							<Label htmlFor={statusId}>Status Publikasi</Label>
							<Controller
								control={control}
								name="status"
								render={({ field }) => (
									<Select
										value={field.value}
										onValueChange={(val) =>
											field.onChange(val as "published" | "archived")
										}
									>
										<SelectTrigger id={statusId}>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="published">
												Published (Aktif)
											</SelectItem>
											<SelectItem value="archived">
												Archived (Diarsipkan)
											</SelectItem>
										</SelectContent>
									</Select>
								)}
							/>
						</div>
					</div>

					<div className="space-y-1.5">
						<div className="flex items-baseline justify-between gap-2">
							<Label htmlFor={descId}>Deskripsi</Label>
							<span className="text-xs tabular-nums text-muted-foreground">
								{currentValues.description.trim().length} / 500 karakter
							</span>
						</div>
						<Textarea
							id={descId}
							rows={3}
							maxLength={500}
							placeholder="Ceritakan menu andalan, porsi, atau suasana warung..."
							{...register("description")}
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
					draft={{
						district: currentValues.district,
						lat: currentValues.lat,
						lng: currentValues.lng,
					}}
					errors={{
						lat: errors.lat?.message,
						lng: errors.lng?.message,
					}}
					geoMessage={geoMessage}
					mapsLinkInput={mapsLinkInput}
					defaultMapTab="gmaps"
					onGeoMessageChange={setGeoMessage}
					onMapsLinkInputChange={setMapsLinkInput}
					onChangeDraft={(updater) => {
						const next = updater({
							district: currentValues.district,
							lat: currentValues.lat,
							lng: currentValues.lng,
						});
						setValue("lat", next.lat, { shouldDirty: true });
						setValue("lng", next.lng, { shouldDirty: true });
						clearErrors(["lat", "lng"]);
					}}
				/>

				<AddPlaceLivePreview
					draft={{
						name: currentValues.name,
						category: currentValues.category,
						district: currentValues.district,
						address: currentValues.address,
						openingHours: currentValues.openingHours,
						priceRange: currentValues.priceRange,
						description: currentValues.description,
						photoPreview: photoItems[0]?.url ?? place.photos[0] ?? "",
						verificationStatus: place.verificationStatus,
						averageRating: place.averageRating,
						reviewCount: place.reviewCount,
						status: currentValues.status,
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
						disabled={isSubmitting}
					>
						<Save className="size-4" aria-hidden="true" />
						{isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
					</Button>
				</div>
			</div>
		</form>
	);
}
