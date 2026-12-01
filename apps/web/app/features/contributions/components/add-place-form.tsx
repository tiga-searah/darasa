import { ImagePlus, MapPinPlus, X } from "lucide-react";
import { useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link } from "react-router";
import { LegalityDocumentField } from "~/components/shared/legality-document-field";
import { PhotoUploadDropzone } from "~/components/shared/photo-upload-dropzone";
import { AddPlaceLivePreview } from "~/components/shared/place-live-preview";
import { AddPlaceLocationSection } from "~/components/shared/place-location-section";
import {
	OpeningHoursField,
	PriceRangeField,
} from "~/components/shared/place-schedule-price-fields";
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
import {
	BATANG_DISTRICTS,
	DISTRICT_COORDINATES,
	PLACE_CATEGORIES,
} from "~/data/batang-places";
import { isDistrictDefaultCoords } from "~/features/contributions/utils/add-place-draft-storage";
import { getErrorMessage } from "~/lib/error-messages";
import { readCompressedImageFiles } from "~/lib/media-files";
import type { BatangDistrict, PlaceCategory } from "~/lib/types";
import { cn } from "~/lib/utils";
import {
	type AddPlaceDraft,
	type AddPlaceErrorField,
	validateAddPlaceDraft,
} from "../utils/add-place-validation";
import { AddPlaceSuccess } from "./add-place-success";

export type { AddPlaceDraft } from "../utils/add-place-validation";

interface AddPlaceFormProps {
	draft: AddPlaceDraft;
	onChangeDraft: (updater: (prev: AddPlaceDraft) => AddPlaceDraft) => void;
	onSubmitPlace: (input: {
		name: string;
		category: PlaceCategory;
		district: BatangDistrict;
		address: string;
		lat: number;
		lng: number;
		openingHours: string;
		priceRange: string;
		description: string;
		photos: string[];
		legalityDocumentName?: string;
		legalityDocumentUrl?: string;
	}) => Promise<{ slug: string; name: string; legalityDocumentName?: string }>;
	onResetDraft: () => void;
}

export function AddPlaceForm({
	draft,
	onChangeDraft,
	onSubmitPlace,
	onResetDraft,
}: AddPlaceFormProps) {
	const [mapsLinkInput, setMapsLinkInput] = useState("");
	const [geoMessage, setGeoMessage] = useState<string | null>(null);
	const [hasCustomLocation, setHasCustomLocation] = useState(false);
	const [photoError, setPhotoError] = useState<string | null>(null);
	const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [createdPlace, setCreatedPlace] = useState<{
		slug: string;
		name: string;
		legalityDocumentName?: string;
	} | null>(null);

	const {
		control,
		register,
		setError,
		clearErrors,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<AddPlaceDraft>({
		values: draft,
		resetOptions: { keepErrors: true },
	});

	const nameId = useId();
	const distId = useId();
	const addrId = useId();
	const hoursId = useId();
	const priceId = useId();
	const descId = useId();
	const photoId = useId();
	const legalityId = useId();

	const handleDistrictChange = (nextDistrict: BatangDistrict) => {
		const coords = DISTRICT_COORDINATES[nextDistrict];
		const preserveLocation =
			hasCustomLocation || !isDistrictDefaultCoords(draft);
		clearErrors(["district", "lat", "lng"]);
		onChangeDraft((prev) => ({
			...prev,
			district: nextDistrict,
			...(preserveLocation
				? {}
				: {
						lat: String(coords.lat),
						lng: String(coords.lng),
					}),
		}));
	};

	const handleLocationDraftChange = (
		updater: (prev: AddPlaceDraft) => AddPlaceDraft,
	) => {
		setHasCustomLocation(true);
		clearErrors(["lat", "lng"]);
		onChangeDraft(updater);
	};

	const handleFiles = async (files: FileList | File[] | null) => {
		if (!files || files.length === 0) return;
		setIsCompressingPhoto(true);
		setPhotoError(null);
		try {
			const { urls, error } = await readCompressedImageFiles([files[0]]);
			if (error) {
				setPhotoError(error);
				return;
			}
			clearErrors("photoPreview");
			if (urls[0]) {
				onChangeDraft((prev) => ({ ...prev, photoPreview: urls[0] }));
			}
		} finally {
			setIsCompressingPhoto(false);
		}
	};

	const onSubmit = handleSubmit(async (values) => {
		setSubmitError(null);
		clearErrors();
		const validation = validateAddPlaceDraft(values);
		if (!validation.isValid) {
			for (const [key, message] of Object.entries(validation.errors)) {
				if (!message) continue;
				const field = key as AddPlaceErrorField;
				if (field === "photo") {
					setError("photoPreview", { type: "manual", message });
				} else if (field === "legalityDocument") {
					setError("legalityDocumentUrl", { type: "manual", message });
				} else {
					setError(field, { type: "manual", message });
				}
			}
			return;
		}

		try {
			const created = await onSubmitPlace({
				name: values.name.trim().replace(/\s+/g, " "),
				category: values.category,
				district: values.district,
				address: values.address.trim().replace(/\s+/g, " "),
				lat: validation.parsedLat,
				lng: validation.parsedLng,
				openingHours: validation.formattedOpeningHours,
				priceRange: validation.formattedPriceRange,
				description: values.description.trim().replace(/\s+/g, " "),
				photos: [values.photoPreview],
				legalityDocumentName: values.legalityDocumentName.trim() || undefined,
				legalityDocumentUrl: values.legalityDocumentUrl.trim() || undefined,
			});

			onResetDraft();
			clearErrors();
			setPhotoError(null);
			setGeoMessage(null);
			setHasCustomLocation(false);
			setMapsLinkInput("");
			setCreatedPlace(created);
		} catch (err) {
			setSubmitError(
				getErrorMessage(
					err,
					"Gagal mengirim data tempat kuliner. Silakan coba lagi.",
				),
			);
		}
	});

	if (createdPlace) {
		return (
			<AddPlaceSuccess
				place={createdPlace}
				onAddAnother={() => {
					setCreatedPlace(null);
					clearErrors();
					setPhotoError(null);
					setGeoMessage(null);
					setHasCustomLocation(false);
					setMapsLinkInput("");
					onResetDraft();
				}}
			/>
		);
	}

	const descLen = draft.description.trim().length;
	const hasErrors = Object.keys(errors).length > 0;

	return (
		<form
			onSubmit={onSubmit}
			noValidate
			className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-8"
		>
			<div className="lg:col-span-7 lg:col-start-1 lg:row-start-1 space-y-8">
				<section className="space-y-5">
					<div className="space-y-0.5">
						<h2 className="text-base font-bold text-foreground">
							Detail Tempat Kuliner
						</h2>
						<p className="text-xs text-muted-foreground">
							Semua kolom bertanda bintang (
							<span className="text-red-text">*</span>) wajib diisi agar data
							kuliner Batang lengkap dan akurat.
						</p>
					</div>

					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div className="sm:col-span-2 space-y-1.5">
							<Label htmlFor={nameId}>
								Nama tempat kuliner <span className="text-red-text">*</span>
							</Label>
							<Input
								id={nameId}
								type="text"
								required
								maxLength={120}
								aria-invalid={Boolean(errors.name)}
								placeholder="Contoh: Warung Soto Ayam Bu Karmini"
								{...register("name", {
									onChange: (e) => {
										const value = e.target.value;
										clearErrors("name");
										onChangeDraft((prev) => ({ ...prev, name: value }));
									},
								})}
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
													onClick={() => {
														clearErrors("category");
														onChangeDraft((prev) => ({
															...prev,
															category: cat,
														}));
													}}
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
									{errors.category?.message ? (
										<p
											role="alert"
											className="text-xs font-medium text-red-text"
										>
											{errors.category.message}
										</p>
									) : null}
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
											handleDistrictChange(val as BatangDistrict)
										}
									>
										<SelectTrigger
											id={distId}
											aria-invalid={Boolean(errors.district)}
										>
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
							{errors.district?.message ? (
								<p role="alert" className="text-xs font-medium text-red-text">
									{errors.district.message}
								</p>
							) : null}
						</div>

						<div className="space-y-1.5">
							<Label htmlFor={addrId}>
								Alamat atau patokan <span className="text-red-text">*</span>
							</Label>
							<Input
								id={addrId}
								type="text"
								required
								maxLength={250}
								aria-invalid={Boolean(errors.address)}
								placeholder="Contoh: Sebelah barat Pasar Limpung"
								{...register("address", {
									onChange: (e) => {
										const value = e.target.value;
										clearErrors("address");
										onChangeDraft((prev) => ({ ...prev, address: value }));
									},
								})}
							/>
							{errors.address?.message ? (
								<p role="alert" className="text-xs font-medium text-red-text">
									{errors.address.message}
								</p>
							) : null}
						</div>
					</div>
				</section>

				<section className="space-y-5">
					<div className="space-y-0.5">
						<h2 className="text-base font-bold text-foreground">
							Jam Operasional, Harga, Deskripsi &amp; Foto
						</h2>
						<p className="text-xs text-muted-foreground">
							Ketik angka jam dan nominal harga langsung (pemisah dan format
							otomatis rapi), lalu lengkapi deskripsi serta foto tempat.
						</p>
					</div>

					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Controller
							control={control}
							name="openingHours"
							render={({ field }) => (
								<OpeningHoursField
									id={hoursId}
									required
									showPresets
									value={field.value}
									error={errors.openingHours?.message}
									onChange={(nextValue, nextError) => {
										if (nextError) {
											setError("openingHours", {
												type: "manual",
												message: nextError,
											});
										} else {
											clearErrors("openingHours");
										}
										if (nextValue !== draft.openingHours) {
											onChangeDraft((prev) => ({
												...prev,
												openingHours: nextValue,
											}));
										}
									}}
									onBlurError={(err) => {
										if (err) {
											setError("openingHours", {
												type: "manual",
												message: err,
											});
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
									required
									showPresets
									value={field.value}
									error={errors.priceRange?.message}
									onChange={(nextValue) => {
										clearErrors("priceRange");
										onChangeDraft((prev) => ({
											...prev,
											priceRange: nextValue,
										}));
									}}
									onBlurError={(err) => {
										if (err) {
											setError("priceRange", {
												type: "manual",
												message: err,
											});
										}
									}}
								/>
							)}
						/>
					</div>

					<div className="space-y-1.5">
						<div className="flex items-baseline justify-between gap-2">
							<Label htmlFor={descId}>
								Deskripsi singkat <span className="text-red-text">*</span>
							</Label>
							<span
								className={cn(
									"text-xs tabular-nums",
									descLen >= 15
										? "font-medium text-primary-hover"
										: "text-muted-foreground",
								)}
							>
								{descLen} / 15 karakter min
							</span>
						</div>
						<Textarea
							id={descId}
							rows={3}
							required
							maxLength={500}
							aria-invalid={Boolean(errors.description)}
							placeholder="Ceritakan menu andalan, porsi, atau suasana warung..."
							{...register("description", {
								onChange: (e) => {
									const value = e.target.value;
									clearErrors("description");
									onChangeDraft((prev) => ({ ...prev, description: value }));
								},
							})}
						/>
						{errors.description?.message ? (
							<p role="alert" className="text-xs font-medium text-red-text">
								{errors.description.message}
							</p>
						) : null}
					</div>

					<div className="space-y-2">
						<Label htmlFor={photoId}>
							Foto tempat <span className="text-red-text">*</span>
						</Label>
						<PhotoUploadDropzone
							id={photoId}
							icon={ImagePlus}
							title={
								isCompressingPhoto
									? "Mengompres foto..."
									: "Pilih atau seret foto ke sini"
							}
							subtitle="JPG, PNG, atau WebP maks. 15 MB (otomatis dikompres)"
							required
							hasError={Boolean(errors.photoPreview)}
							className="min-h-19"
							onFilesSelected={handleFiles}
						/>
						{photoError || errors.photoPreview?.message ? (
							<p role="alert" className="text-xs font-medium text-red-text">
								{photoError ?? errors.photoPreview?.message}
							</p>
						) : null}
						{draft.photoPreview ? (
							<div className="relative inline-block">
								<Image
									src={draft.photoPreview}
									alt="Pratinjau foto tempat baru"
									width={208}
									height={128}
									className="h-32 w-52 rounded-[10px] border border-border object-cover"
								/>
								<button
									type="button"
									onClick={() =>
										onChangeDraft((prev) => ({ ...prev, photoPreview: "" }))
									}
									aria-label="Hapus pratinjau foto"
									className="absolute right-1.5 top-1.5 inline-flex size-11 items-center justify-center rounded-full bg-card/95 text-foreground border border-border shadow-xs hover:bg-background"
								>
									<X className="size-4" aria-hidden="true" />
								</button>
							</div>
						) : null}
					</div>

					<LegalityDocumentField
						id={legalityId}
						label="Surat legalitas usaha"
						helperText="Unggah NIB, SKU, SIUP, atau surat keterangan usaha jika ini usaha Anda sendiri agar bisa diverifikasi admin."
						fileName={draft.legalityDocumentName}
						fileUrl={draft.legalityDocumentUrl}
						error={errors.legalityDocumentUrl?.message}
						onChangeFile={(file) => {
							clearErrors("legalityDocumentUrl");
							onChangeDraft((prev) => ({
								...prev,
								legalityDocumentName: file?.fileName ?? "",
								legalityDocumentUrl: file?.fileUrl ?? "",
							}));
						}}
						onError={(err) => {
							if (err) {
								setError("legalityDocumentUrl", {
									type: "manual",
									message: err,
								});
							} else {
								clearErrors("legalityDocumentUrl");
							}
						}}
					/>
				</section>
			</div>

			<div className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 space-y-8">
				<AddPlaceLocationSection
					draft={draft}
					errors={{
						lat: errors.lat?.message,
						lng: errors.lng?.message,
					}}
					geoMessage={geoMessage}
					mapsLinkInput={mapsLinkInput}
					onGeoMessageChange={setGeoMessage}
					onMapsLinkInputChange={setMapsLinkInput}
					onChangeDraft={handleLocationDraftChange}
				/>

				<AddPlaceLivePreview draft={draft} />
			</div>

			<div className="lg:col-span-7 lg:col-start-1 lg:row-start-2 lg:self-start space-y-4">
				{hasErrors ? (
					<p role="alert" className="text-xs font-medium text-red-text">
						Periksa kembali data wajib bertanda bintang (*) yang belum valid.
					</p>
				) : null}
				{submitError ? (
					<p role="alert" className="text-xs font-medium text-red-text">
						{submitError}
					</p>
				) : null}

				<div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
					<Button asChild variant="ghost" className="w-full sm:w-auto">
						<Link to="/contribute">Batal</Link>
					</Button>
					<Button
						type="submit"
						size="lg"
						className="w-full sm:w-auto"
						disabled={isSubmitting || isCompressingPhoto}
					>
						<MapPinPlus className="size-4" aria-hidden="true" />
						{isSubmitting ? "Mengirim..." : "Kirim"}
					</Button>
				</div>
			</div>
		</form>
	);
}
