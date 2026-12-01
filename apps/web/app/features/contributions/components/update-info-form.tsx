import {
	Camera,
	CheckCircle2,
	GitPullRequest,
	Lock,
	PencilLine,
	RotateCcw,
	Trash2,
	X,
} from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Link } from "react-router";
import { PhotoUploadDropzone } from "~/components/shared/photo-upload-dropzone";
import {
	OpeningHoursField,
	PriceRangeField,
} from "~/components/shared/place-schedule-price-fields";
import { WhatsappInputField } from "~/components/shared/whatsapp-input-field";
import { Badge } from "~/components/ui/badge";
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
import type { PlaceWithMetrics } from "~/context/darasa-store";
import { BATANG_DISTRICTS, PLACE_CATEGORIES } from "~/data/batang-places";
import {
	computeUpdateInfoChangedFields,
	toUpdateInfoDefaults,
	type UpdateInfoFormValues,
} from "~/features/contributions/utils/update-info-form";
import { ApiClientError, api } from "~/lib/api-client";
import { mapApiPlaceDetail } from "~/lib/api-mappers";
import { getErrorMessage } from "~/lib/error-messages";
import { readImageFiles } from "~/lib/media-files";
import {
	parseOpeningHoursValue,
	parsePriceRangeValue,
} from "~/lib/place-validation";
import type {
	BatangDistrict,
	CulinaryPlace,
	PlaceCategory,
	PlaceEditSuggestion,
	UserAccount,
} from "~/lib/types";
import { toStoredWhatsappNumber, validateWhatsappNumber } from "~/lib/whatsapp";
import { EditSuggestionsSection } from "./edit-suggestions-section";
import { PlacePicker } from "./place-picker";

interface UpdateInfoFormProps {
	places: PlaceWithMetrics[];
	selectedPlaceId: string;
	currentUser: UserAccount;
	editSuggestions: PlaceEditSuggestion[];
	isPlaceCreator: (place: CulinaryPlace) => boolean;
	onSelectPlace: (placeId: string) => void;
	onSuggestUpdate: (
		placeId: string,
		updates: Partial<
			Pick<
				CulinaryPlace,
				"address" | "openingHours" | "priceRange" | "phone" | "description"
			>
		>,
		note?: string,
	) => Promise<{ applied: boolean }>;
	onAdminUpdatePlace: (
		placeId: string,
		updates: Partial<
			Pick<
				CulinaryPlace,
				| "name"
				| "category"
				| "district"
				| "address"
				| "openingHours"
				| "priceRange"
				| "phone"
				| "description"
			>
		>,
	) => Promise<void>;
	onReviewSuggestion: (
		suggestionId: string,
		decision: "approved" | "rejected",
		note?: string,
	) => Promise<void>;
	onAddPhoto: (placeId: string, photoUrl: string) => Promise<void>;
	onDeletePhoto: (placeId: string, photoId: string) => Promise<void>;
	onUpsertPlace: (place: PlaceWithMetrics) => void;
	onRequestAddNewPlace: (prefillName: string) => void;
}

export function UpdateInfoForm({
	places,
	selectedPlaceId,
	currentUser,
	editSuggestions,
	isPlaceCreator,
	onSelectPlace,
	onSuggestUpdate,
	onAdminUpdatePlace,
	onReviewSuggestion,
	onAddPhoto,
	onDeletePhoto,
	onUpsertPlace,
	onRequestAddNewPlace,
}: UpdateInfoFormProps) {
	const selectedPlace =
		places.find((p) => p.id === selectedPlaceId) ?? places[0];

	const [queuedPhotos, setQueuedPhotos] = useState<string[]>([]);
	const [photoError, setPhotoError] = useState<string | null>(null);
	const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);
	const [formError, setFormError] = useState<string | null>(null);
	const [savedSummary, setSavedSummary] = useState<{
		name: string;
		slug: string;
		message: string;
	} | null>(null);

	const defaults = toUpdateInfoDefaults(selectedPlace);
	const {
		control,
		register,
		reset,
		setValue,
		setError,
		clearErrors,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<UpdateInfoFormValues>({
		defaultValues: defaults,
	});

	const watchedValues = useWatch({ control });
	const currentValues: UpdateInfoFormValues = {
		...defaults,
		...watchedValues,
	};

	const nameId = useId();
	const catId = useId();
	const distId = useId();
	const addrId = useId();
	const hoursId = useId();
	const priceId = useId();
	const phoneId = useId();
	const descId = useId();
	const noteId = useId();
	const photoInputId = useId();

	useEffect(() => {
		if (!selectedPlace) return;
		reset(toUpdateInfoDefaults(selectedPlace));
		setQueuedPhotos([]);
		setPhotoError(null);
		setFormError(null);
	}, [selectedPlace, reset]);

	// Fetch full place detail when photoItems / ownerId haven't been hydrated yet.
	useEffect(() => {
		if (!selectedPlace?.slug) return;
		if (selectedPlace.photoItems !== undefined) return;
		let cancelled = false;
		api.places
			.detail(selectedPlace.slug)
			.then((res) => {
				if (cancelled) return;
				onUpsertPlace(mapApiPlaceDetail(res.data, selectedPlace.reviews));
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [selectedPlace, onUpsertPlace]);

	const isAdmin = currentUser.role === "admin";
	const isClaimed = Boolean(
		selectedPlace &&
			(selectedPlace.ownerId ||
				selectedPlace.verificationStatus === "owner_verified"),
	);
	const isOwner = Boolean(
		selectedPlace?.ownerId && selectedPlace.ownerId === currentUser.id,
	);
	const isCreator = Boolean(selectedPlace && isPlaceCreator(selectedPlace));
	const isInfoEditBlocked = isClaimed && !isAdmin;
	const requiresSuggestion = !isClaimed && !isAdmin && !isCreator;

	const changedFields = computeUpdateInfoChangedFields(
		currentValues,
		selectedPlace,
		isAdmin,
	);

	const hasInfoChanges =
		Object.values(changedFields).some(Boolean) ||
		currentValues.note.trim().length > 0;
	const hasAnyChange =
		(hasInfoChanges && !isInfoEditBlocked) || queuedPhotos.length > 0;

	const placeSuggestions = useMemo(() => {
		if (!selectedPlace) return { incoming: [], outgoing: [] };
		const related = editSuggestions.filter(
			(item) => item.placeId === selectedPlace.id,
		);
		const incoming = isAdmin
			? related.filter((item) => item.status === "pending")
			: [];
		const outgoing = related.filter(
			(item) => item.proposerId === currentUser.id,
		);
		return { incoming, outgoing };
	}, [editSuggestions, selectedPlace, isAdmin, currentUser.id]);

	const handleFiles = async (files: FileList | File[] | null) => {
		if (!files || files.length === 0) return;
		const { urls, error: fileErr } = await readImageFiles(files);
		if (fileErr) {
			setPhotoError(fileErr);
			return;
		}
		setPhotoError(null);
		setFormError(null);
		setSavedSummary(null);
		setQueuedPhotos((prev) =>
			Array.from(new Set([...prev, ...urls])).slice(0, 6),
		);
	};

	const handleDeleteExistingPhoto = async (photoId: string) => {
		if (!selectedPlace || deletingPhotoId) return;
		setDeletingPhotoId(photoId);
		setPhotoError(null);
		setFormError(null);
		setSavedSummary(null);
		try {
			await onDeletePhoto(selectedPlace.id, photoId);
			setSavedSummary({
				name: selectedPlace.name,
				slug: selectedPlace.slug,
				message: `Foto pada "${selectedPlace.name}" berhasil dihapus.`,
			});
		} catch (err) {
			const msg =
				err instanceof ApiClientError && err.status === 403
					? "Hanya kontributor pengunggah foto, pemilik usaha, atau admin yang dapat menghapus foto ini."
					: getErrorMessage(err, "Gagal menghapus foto tempat.");
			setPhotoError(msg);
		} finally {
			setDeletingPhotoId(null);
		}
	};

	const handleReset = () => {
		if (!selectedPlace) return;
		reset(toUpdateInfoDefaults(selectedPlace));
		setQueuedPhotos([]);
		setPhotoError(null);
		setFormError(null);
	};

	const onSubmit = handleSubmit(async (values) => {
		if (!selectedPlace) return;
		const submitChanges = computeUpdateInfoChangedFields(
			values,
			selectedPlace,
			isAdmin,
		);
		const submitHasInfoChanges =
			Object.values(submitChanges).some(Boolean) ||
			values.note.trim().length > 0;
		const submitHasAnyChange =
			(submitHasInfoChanges && !isInfoEditBlocked) || queuedPhotos.length > 0;

		if (!submitHasAnyChange) {
			setFormError(
				isInfoEditBlocked
					? "Tempat sudah diklaim pemilik. Tambahkan foto baru atau kelola lewat halaman Usahamu."
					: "Ubah minimal satu informasi tempat, tambahkan foto baru, atau tulis catatan perubahan terlebih dahulu.",
			);
			return;
		}

		let nextOpeningHours = selectedPlace.openingHours;
		if (submitChanges.hours && !isInfoEditBlocked) {
			const hoursCheck = parseOpeningHoursValue(values.hours);
			if (hoursCheck.error) {
				setError("hours", { type: "manual", message: hoursCheck.error });
				setFormError(hoursCheck.error);
				return;
			}
			nextOpeningHours = hoursCheck.formatted;
		}

		let nextPriceRange = selectedPlace.priceRange;
		if (submitChanges.price && !isInfoEditBlocked) {
			const priceCheck = parsePriceRangeValue(values.price);
			if (priceCheck.error) {
				setError("price", { type: "manual", message: priceCheck.error });
				setFormError(priceCheck.error);
				return;
			}
			nextPriceRange = priceCheck.formatted;
		}

		let nextPhone = selectedPlace.phone;
		if (submitChanges.phone && !isInfoEditBlocked) {
			if (!values.phoneSuffix.trim()) {
				nextPhone = undefined;
			} else {
				const fullWhatsapp = toStoredWhatsappNumber(values.phoneSuffix);
				const waCheck = validateWhatsappNumber(fullWhatsapp);
				if (!waCheck.valid) {
					const message =
						waCheck.error ?? "Masukkan nomor WhatsApp aktif yang valid.";
					setError("phoneSuffix", { type: "manual", message });
					setFormError(message);
					return;
				}
				nextPhone = fullWhatsapp;
			}
		}

		try {
			let suggestionSent = false;
			const shouldSendInfo = submitHasInfoChanges && !isInfoEditBlocked;
			if (shouldSendInfo) {
				if (isAdmin) {
					await onAdminUpdatePlace(selectedPlace.id, {
						name: values.name.trim() || selectedPlace.name,
						category: values.category,
						district: values.district,
						address: values.address.trim() || selectedPlace.address,
						openingHours: nextOpeningHours,
						priceRange: nextPriceRange,
						phone: nextPhone ?? "",
						description: values.description.trim() || selectedPlace.description,
					});
				} else {
					const res = await onSuggestUpdate(
						selectedPlace.id,
						{
							address: values.address.trim() || selectedPlace.address,
							openingHours: nextOpeningHours,
							priceRange: nextPriceRange,
							phone: nextPhone,
							description:
								values.description.trim() || selectedPlace.description,
						},
						values.note,
					);
					suggestionSent = !res.applied;
				}
			}

			const addedPhotoCount = queuedPhotos.length;
			for (const url of queuedPhotos) {
				await onAddPhoto(selectedPlace.id, url);
			}

			const infoMessage = suggestionSent
				? `Usulan edit untuk "${selectedPlace.name}" telah dikirim ke Admin untuk ditinjau.`
				: `Pembaruan informasi "${selectedPlace.name}" telah disimpan.`;

			const message =
				shouldSendInfo && addedPhotoCount > 0
					? `${infoMessage} ${addedPhotoCount} foto baru juga berhasil ditambahkan.`
					: addedPhotoCount > 0
						? `${addedPhotoCount} foto baru berhasil ditambahkan ke "${selectedPlace.name}".`
						: infoMessage;

			setValue("note", "");
			setQueuedPhotos([]);
			setPhotoError(null);
			setFormError(null);
			clearErrors();
			setSavedSummary({
				name: selectedPlace.name,
				slug: selectedPlace.slug,
				message,
			});
		} catch (err) {
			setFormError(
				getErrorMessage(
					err,
					"Gagal menyimpan pembaruan informasi. Silakan coba lagi.",
				),
			);
		}
	});

	const galleryItems = useMemo(() => {
		if (!selectedPlace) return [];
		if (selectedPlace.photoItems && selectedPlace.photoItems.length > 0) {
			return selectedPlace.photoItems.map((item) => ({
				id: item.id,
				url: item.url,
				canDelete: true,
			}));
		}
		return selectedPlace.photos.map((url, idx) => ({
			id: `url-${idx}`,
			url,
			canDelete: false,
		}));
	}, [selectedPlace]);

	return (
		<form
			onSubmit={onSubmit}
			className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10"
		>
			<div className="lg:col-span-5 space-y-5">
				<PlacePicker
					places={places}
					selectedPlaceId={selectedPlace?.id ?? ""}
					onSelectPlace={(id) => {
						onSelectPlace(id);
						setSavedSummary(null);
					}}
					label="Pilih tempat yang ingin diperbarui"
					onRequestAddNewPlace={onRequestAddNewPlace}
					renderPlaceMeta={(p) =>
						`${p.photos.length} foto · ${p.phone ? p.openingHours : "Belum ada kontak"}`
					}
					listClassName="lg:max-h-85"
				/>

				{selectedPlace ? (
					<div className="space-y-2.5">
						<div className="flex items-center justify-between gap-2">
							<p className="text-xs font-medium text-muted-foreground">
								Galeri saat ini ({galleryItems.length} foto)
							</p>
							{galleryItems.some((item) => item.canDelete) ? (
								<span className="text-[11px] text-muted-foreground">
									Klik ikon sampah untuk menghapus foto Anda
								</span>
							) : null}
						</div>

						{photoError ? (
							<p role="alert" className="text-xs font-medium text-red-text">
								{photoError}
							</p>
						) : null}

						{galleryItems.length === 0 ? (
							<p className="rounded-md border border-dashed border-border bg-background/50 px-3 py-2.5 text-xs text-muted-foreground">
								Belum ada foto tersimpan untuk tempat ini. Foto Anda akan
								menjadi yang pertama.
							</p>
						) : (
							<div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-3">
								{galleryItems.map((item, idx) => (
									<div key={item.id} className="relative">
										<Image
											src={item.url}
											alt={`Foto ${idx + 1} ${selectedPlace.name}`}
											width={200}
											height={125}
											className="aspect-16/10 w-full rounded-md border border-border object-cover bg-muted"
										/>
										{item.canDelete ? (
											<button
												type="button"
												disabled={deletingPhotoId === item.id}
												onClick={() => handleDeleteExistingPhoto(item.id)}
												aria-label={`Hapus foto ${idx + 1} ${selectedPlace.name}`}
												className="absolute right-1 top-1 inline-flex size-7 items-center justify-center rounded-full border border-border bg-card/95 text-red-text shadow-xs hover:bg-red-soft disabled:opacity-50"
											>
												<Trash2 className="size-3.5" aria-hidden="true" />
											</button>
										) : null}
									</div>
								))}
							</div>
						)}
					</div>
				) : null}

				{selectedPlace && !isClaimed ? (
					<p>
						<Link
							to={`/claim?placeId=${selectedPlace.id}`}
							className="inline-flex min-h-11 items-center text-xs font-semibold text-primary hover:underline underline-offset-4"
						>
							Pemilik usaha ini? Ajukan klaim profil
						</Link>
					</p>
				) : null}
			</div>

			<div className="lg:col-span-7 space-y-6">
				<div className="space-y-1">
					<h2 className="text-lg font-bold text-foreground">
						Perbarui Informasi &amp; Foto Tempat
					</h2>
					<p className="text-xs sm:text-sm text-muted-foreground">
						Koreksi informasi tempat kuliner atau unggah dan kelola foto dari
						lokasi kuliner.
					</p>
				</div>

				{selectedPlace && !isAdmin ? (
					isClaimed ? (
						<div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-accent-yellow/50 bg-yellow-soft px-4 py-3 text-xs font-medium text-yellow-text">
							<div className="flex items-start gap-2.5">
								<Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
								<span>
									{isOwner
										? "Dikelola oleh pemilik di halaman Usahamu."
										: "Sudah diklaim dan hanya dapat diubah oleh pemiliknya."}
								</span>
							</div>
							{isOwner ? (
								<Link
									to={`/owner?placeId=${selectedPlace.id}`}
									className="font-semibold underline underline-offset-4"
								>
									Kelola di Usahamu
								</Link>
							) : null}
						</div>
					) : requiresSuggestion ? (
						<div className="flex items-start gap-2.5 rounded-[10px] border border-border bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
							<GitPullRequest
								className="mt-0.5 size-4 shrink-0 text-primary"
								aria-hidden="true"
							/>
							<span>
								Perubahan dikirim sebagai usulan edit untuk ditinjau admin.
							</span>
						</div>
					) : null
				) : null}

				{savedSummary ? (
					<div
						role="status"
						className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-primary/30 bg-primary-soft px-4 py-3 text-sm text-primary-hover"
					>
						<div className="flex items-center gap-2 font-medium">
							<CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
							<span>{savedSummary.message}</span>
						</div>
						<Link
							to={`/places/${savedSummary.slug}`}
							className="text-xs font-semibold underline underline-offset-4"
						>
							Lihat halaman tempat
						</Link>
					</div>
				) : null}

				{formError ? (
					<div
						role="alert"
						className="rounded-md border border-secondary-red/40 bg-red-soft px-4 py-3 text-sm font-medium text-red-text"
					>
						{formError}
					</div>
				) : null}

				<fieldset
					disabled={isInfoEditBlocked}
					className={
						isInfoEditBlocked
							? "grid grid-cols-1 gap-4 opacity-60 sm:grid-cols-2"
							: "grid grid-cols-1 gap-4 sm:grid-cols-2"
					}
				>
					{isAdmin ? (
						<>
							<div className="sm:col-span-2 space-y-1.5">
								<div className="flex items-center justify-between gap-2">
									<Label htmlFor={nameId}>Nama Tempat</Label>
									{changedFields.name ? (
										<Badge variant="default">Diubah</Badge>
									) : null}
								</div>
								<Input id={nameId} {...register("name")} />
							</div>

							<div className="space-y-1.5">
								<div className="flex items-center justify-between gap-2">
									<Label htmlFor={catId}>Kategori</Label>
									{changedFields.category ? (
										<Badge variant="default">Diubah</Badge>
									) : null}
								</div>
								<Controller
									control={control}
									name="category"
									render={({ field }) => (
										<Select
											value={field.value}
											onValueChange={(val) =>
												field.onChange(val as PlaceCategory)
											}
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
									)}
								/>
							</div>

							<div className="space-y-1.5">
								<div className="flex items-center justify-between gap-2">
									<Label htmlFor={distId}>Kawasan</Label>
									{changedFields.district ? (
										<Badge variant="default">Diubah</Badge>
									) : null}
								</div>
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
						</>
					) : null}

					<div className="sm:col-span-2 space-y-1.5">
						<div className="flex items-center justify-between gap-2">
							<Label htmlFor={addrId}>Alamat / Patokan</Label>
							{changedFields.address ? (
								<Badge variant="default">Diubah</Badge>
							) : null}
						</div>
						<Input id={addrId} {...register("address")} />
					</div>

					<Controller
						control={control}
						name="hours"
						render={({ field }) => (
							<OpeningHoursField
								id={hoursId}
								label="Jam Buka"
								value={field.value}
								error={errors.hours?.message ?? null}
								labelExtra={
									changedFields.hours ? (
										<Badge variant="default">Diubah</Badge>
									) : null
								}
								onChange={(nextValue, nextError) => {
									field.onChange(nextValue);
									if (nextError) {
										setError("hours", { type: "manual", message: nextError });
									} else {
										clearErrors("hours");
									}
									if (formError) setFormError(null);
								}}
								onBlurError={(blurErr) => {
									if (blurErr) {
										setError("hours", { type: "manual", message: blurErr });
									} else {
										clearErrors("hours");
									}
								}}
							/>
						)}
					/>

					<Controller
						control={control}
						name="price"
						render={({ field }) => (
							<PriceRangeField
								id={priceId}
								label="Kisaran Harga"
								value={field.value}
								error={errors.price?.message ?? null}
								labelExtra={
									changedFields.price ? (
										<Badge variant="default">Diubah</Badge>
									) : null
								}
								onChange={(nextValue) => {
									field.onChange(nextValue);
									clearErrors("price");
									if (formError) setFormError(null);
								}}
								onBlurError={(blurErr) => {
									if (blurErr) {
										setError("price", { type: "manual", message: blurErr });
									} else {
										clearErrors("price");
									}
								}}
							/>
						)}
					/>

					<div className="sm:col-span-2">
						<Controller
							control={control}
							name="phoneSuffix"
							render={({ field }) => (
								<WhatsappInputField
									id={phoneId}
									label="Nomor Kontak / WhatsApp"
									value={field.value}
									error={errors.phoneSuffix?.message ?? null}
									labelExtra={
										changedFields.phone ? (
											<Badge variant="default">Diubah</Badge>
										) : null
									}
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
										if (formError) setFormError(null);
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
					</div>

					<div className="sm:col-span-2 space-y-1.5">
						<div className="flex items-center justify-between gap-2">
							<Label htmlFor={descId}>Deskripsi Tempat</Label>
							{changedFields.description ? (
								<Badge variant="default">Diubah</Badge>
							) : null}
						</div>
						<Textarea id={descId} rows={3} {...register("description")} />
					</div>

					<div className="sm:col-span-2 space-y-1.5">
						<Label htmlFor={noteId}>
							{requiresSuggestion
								? "Alasan / Catatan Usulan Edit (opsional)"
								: "Catatan Perubahan (opsional)"}
						</Label>
						<Textarea
							id={noteId}
							rows={2}
							placeholder="Contoh: Sekarang buka sampai pukul 22.00 WIB di akhir pekan."
							{...register("note")}
						/>
					</div>
				</fieldset>

				<div className="space-y-2.5 pt-1">
					<div className="flex items-center justify-between gap-2">
						<Label htmlFor={photoInputId}>
							Tambah Foto Tempat (opsional, maks. 6 foto)
						</Label>
						{queuedPhotos.length > 0 ? (
							<button
								type="button"
								onClick={() => setQueuedPhotos([])}
								className="text-xs font-medium text-muted-foreground hover:text-foreground"
							>
								Hapus semua ({queuedPhotos.length})
							</button>
						) : null}
					</div>

					<PhotoUploadDropzone
						id={photoInputId}
						icon={Camera}
						title="Pilih atau seret foto menu, hidangan, atau warung"
						subtitle="Format JPG, PNG, atau WebP (maks. 5 MB per foto)"
						multiple
						className="min-h-23"
						titleClassName="font-semibold"
						onFilesSelected={handleFiles}
					/>

					{queuedPhotos.length > 0 ? (
						<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
							{queuedPhotos.map((src, idx) => (
								<div key={src} className="relative">
									<Image
										src={src}
										alt={`Pratinjau foto baru ${idx + 1}`}
										width={240}
										height={150}
										className="aspect-16/10 w-full rounded-md border border-border object-cover"
									/>
									<button
										type="button"
										onClick={() =>
											setQueuedPhotos((prev) =>
												prev.filter((item) => item !== src),
											)
										}
										aria-label={`Hapus foto antrean ${idx + 1}`}
										className="absolute right-1.5 top-1.5 inline-flex size-11 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-xs hover:bg-background"
									>
										<X className="size-4" aria-hidden="true" />
									</button>
								</div>
							))}
						</div>
					) : null}
				</div>

				<div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-2">
					{hasAnyChange ? (
						<Button
							type="button"
							variant="outline"
							className="w-full sm:w-auto"
							onClick={handleReset}
						>
							<RotateCcw className="size-4" aria-hidden="true" />
							Reset
						</Button>
					) : null}
					<Button
						type="submit"
						size="lg"
						className="w-full sm:w-auto"
						disabled={
							!selectedPlace ||
							isSubmitting ||
							(isInfoEditBlocked && queuedPhotos.length === 0)
						}
					>
						<PencilLine className="size-4" aria-hidden="true" />
						{isSubmitting
							? "Menyimpan..."
							: isInfoEditBlocked
								? "Unggah Foto"
								: requiresSuggestion && hasInfoChanges
									? "Kirim Usulan Edit"
									: "Simpan Pembaruan"}
					</Button>
				</div>

				{placeSuggestions.incoming.length > 0 ||
				placeSuggestions.outgoing.length > 0 ? (
					<div className="border-t border-border pt-6">
						<EditSuggestionsSection
							title={`Usulan Edit untuk ${selectedPlace?.name ?? "Tempat Ini"}`}
							incoming={placeSuggestions.incoming}
							outgoing={placeSuggestions.outgoing}
							onReview={onReviewSuggestion}
						/>
					</div>
				) : null}
			</div>
		</form>
	);
}
