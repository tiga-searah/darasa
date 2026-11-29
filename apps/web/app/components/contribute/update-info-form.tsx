import {
	Camera,
	CheckCircle2,
	GitPullRequest,
	Lock,
	PencilLine,
	RotateCcw,
	ShieldCheck,
	Trash2,
	X,
} from "lucide-react";
import {
	type FormEvent,
	useCallback,
	useEffect,
	useId,
	useMemo,
	useState,
} from "react";
import { Link } from "react-router";
import {
	OpeningHoursField,
	PriceRangeField,
} from "~/components/place-schedule-price-fields";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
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
import type {
	BatangDistrict,
	CulinaryPlace,
	PlaceCategory,
	PlaceEditSuggestion,
	UserAccount,
} from "~/lib/types";
import {
	formatWhatsappAfter62,
	toStoredWhatsappNumber,
	validateWhatsappNumber,
} from "~/lib/whatsapp";
import {
	parseOpeningHoursValue,
	parsePriceRangeValue,
	toEditableOpeningHours,
	toEditablePriceRange,
} from "./add-place-validation";
import { EditSuggestionsSection } from "./edit-suggestions-section";
import { PhotoUploadDropzone } from "./photo-upload-dropzone";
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

	const [name, setName] = useState(selectedPlace?.name ?? "");
	const [category, setCategory] = useState<PlaceCategory>(
		selectedPlace?.category ?? "Makanan berat",
	);
	const [district, setDistrict] = useState<BatangDistrict>(
		selectedPlace?.district ?? "Batang Kota",
	);
	const [address, setAddress] = useState(selectedPlace?.address ?? "");
	const [hours, setHours] = useState(() =>
		toEditableOpeningHours(selectedPlace?.openingHours ?? ""),
	);
	const [hoursError, setHoursError] = useState<string | null>(null);
	const [price, setPrice] = useState(() =>
		toEditablePriceRange(selectedPlace?.priceRange ?? ""),
	);
	const [priceError, setPriceError] = useState<string | null>(null);
	const [phoneSuffix, setPhoneSuffix] = useState(() =>
		formatWhatsappAfter62(selectedPlace?.phone ?? ""),
	);
	const [phoneError, setPhoneError] = useState<string | null>(null);
	const [description, setDescription] = useState(
		selectedPlace?.description ?? "",
	);
	const [note, setNote] = useState("");
	const [queuedPhotos, setQueuedPhotos] = useState<string[]>([]);
	const [photoError, setPhotoError] = useState<string | null>(null);
	const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [savedSummary, setSavedSummary] = useState<{
		name: string;
		slug: string;
		message: string;
	} | null>(null);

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

	const syncFormFromPlace = useCallback((place: PlaceWithMetrics) => {
		setName(place.name);
		setCategory(place.category);
		setDistrict(place.district);
		setAddress(place.address);
		setHours(toEditableOpeningHours(place.openingHours));
		setHoursError(null);
		setPrice(toEditablePriceRange(place.priceRange));
		setPriceError(null);
		setPhoneSuffix(formatWhatsappAfter62(place.phone ?? ""));
		setPhoneError(null);
		setDescription(place.description);
		setNote("");
		setQueuedPhotos([]);
		setPhotoError(null);
		setError(null);
	}, []);

	useEffect(() => {
		if (selectedPlace) syncFormFromPlace(selectedPlace);
	}, [selectedPlace, syncFormFromPlace]);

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

	const changedFields = useMemo(() => {
		if (!selectedPlace) {
			return {
				name: false,
				category: false,
				district: false,
				address: false,
				hours: false,
				price: false,
				phone: false,
				description: false,
			};
		}
		return {
			name: isAdmin && name.trim() !== selectedPlace.name.trim(),
			category: isAdmin && category !== selectedPlace.category,
			district: isAdmin && district !== selectedPlace.district,
			address: address.trim() !== selectedPlace.address.trim(),
			hours:
				hours.trim() !==
				toEditableOpeningHours(selectedPlace.openingHours).trim(),
			price:
				price.trim() !== toEditablePriceRange(selectedPlace.priceRange).trim(),
			phone:
				phoneSuffix.trim() !==
				formatWhatsappAfter62(selectedPlace.phone ?? "").trim(),
			description: description.trim() !== selectedPlace.description.trim(),
		};
	}, [
		isAdmin,
		name,
		category,
		district,
		address,
		hours,
		price,
		phoneSuffix,
		description,
		selectedPlace,
	]);

	const hasInfoChanges =
		Object.values(changedFields).some(Boolean) || note.trim().length > 0;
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
		setError(null);
		setSavedSummary(null);
		setQueuedPhotos((prev) =>
			Array.from(new Set([...prev, ...urls])).slice(0, 6),
		);
	};

	const handleDeleteExistingPhoto = async (photoId: string) => {
		if (!selectedPlace || deletingPhotoId) return;
		setDeletingPhotoId(photoId);
		setPhotoError(null);
		setError(null);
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
					: err instanceof ApiClientError
						? err.message
						: "Gagal menghapus foto tempat.";
			setPhotoError(msg);
		} finally {
			setDeletingPhotoId(null);
		}
	};

	const handleReset = () => {
		if (selectedPlace) syncFormFromPlace(selectedPlace);
	};

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		if (isSubmitting || !selectedPlace) return;
		if (!hasAnyChange) {
			setError(
				isInfoEditBlocked
					? "Tempat sudah diklaim pemilik. Tambahkan foto baru atau kelola lewat halaman Usahamu."
					: "Ubah minimal satu informasi tempat, tambahkan foto baru, atau tulis catatan perubahan terlebih dahulu.",
			);
			return;
		}

		let nextOpeningHours = selectedPlace.openingHours;
		if (changedFields.hours && !isInfoEditBlocked) {
			const hoursCheck = parseOpeningHoursValue(hours);
			if (hoursCheck.error) {
				setHoursError(hoursCheck.error);
				setError(hoursCheck.error);
				return;
			}
			nextOpeningHours = hoursCheck.formatted;
		}

		let nextPriceRange = selectedPlace.priceRange;
		if (changedFields.price && !isInfoEditBlocked) {
			const priceCheck = parsePriceRangeValue(price);
			if (priceCheck.error) {
				setPriceError(priceCheck.error);
				setError(priceCheck.error);
				return;
			}
			nextPriceRange = priceCheck.formatted;
		}

		let nextPhone = selectedPlace.phone;
		if (changedFields.phone && !isInfoEditBlocked) {
			if (!phoneSuffix.trim()) {
				nextPhone = undefined;
			} else {
				const fullWhatsapp = toStoredWhatsappNumber(phoneSuffix);
				const waCheck = validateWhatsappNumber(fullWhatsapp);
				if (!waCheck.valid) {
					const message =
						waCheck.error ?? "Masukkan nomor WhatsApp aktif yang valid.";
					setPhoneError(message);
					setError(message);
					return;
				}
				nextPhone = fullWhatsapp;
			}
		}

		setIsSubmitting(true);
		try {
			let suggestionSent = false;
			const shouldSendInfo = hasInfoChanges && !isInfoEditBlocked;
			if (shouldSendInfo) {
				if (isAdmin) {
					await onAdminUpdatePlace(selectedPlace.id, {
						name: name.trim() || selectedPlace.name,
						category,
						district,
						address: address.trim() || selectedPlace.address,
						openingHours: nextOpeningHours,
						priceRange: nextPriceRange,
						phone: nextPhone ?? "",
						description: description.trim() || selectedPlace.description,
					});
				} else {
					const res = await onSuggestUpdate(
						selectedPlace.id,
						{
							address: address.trim() || selectedPlace.address,
							openingHours: nextOpeningHours,
							priceRange: nextPriceRange,
							phone: nextPhone,
							description: description.trim() || selectedPlace.description,
						},
						note,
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

			setNote("");
			setQueuedPhotos([]);
			setPhotoError(null);
			setError(null);
			setSavedSummary({
				name: selectedPlace.name,
				slug: selectedPlace.slug,
				message,
			});
		} catch (err) {
			setError(
				err instanceof ApiClientError
					? err.message
					: "Gagal menyimpan pembaruan informasi. Silakan coba lagi.",
			);
		} finally {
			setIsSubmitting(false);
		}
	};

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
			onSubmit={handleSubmit}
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
					listClassName="lg:max-h-[340px]"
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
							<p className="rounded-[8px] border border-dashed border-border bg-background/50 px-3 py-2.5 text-xs text-muted-foreground">
								Belum ada foto tersimpan untuk tempat ini. Foto Anda akan
								menjadi yang pertama.
							</p>
						) : (
							<div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-3">
								{galleryItems.map((item, idx) => (
									<div key={item.id} className="relative">
										<img
											src={item.url}
											alt={`Foto ${idx + 1} ${selectedPlace.name}`}
											width={200}
											height={125}
											className="aspect-[16/10] w-full rounded-[8px] border border-border object-cover bg-muted"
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
							className="inline-flex min-h-[44px] items-center text-xs font-semibold text-primary hover:underline underline-offset-4"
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

				{selectedPlace ? (
					isAdmin ? (
						<div className="flex items-start gap-2.5 rounded-[10px] border border-primary/30 bg-primary-soft px-4 py-3 text-xs font-medium text-primary-hover">
							<ShieldCheck
								className="mt-0.5 size-4 shrink-0"
								aria-hidden="true"
							/>
							<span>
								<strong>Mode Admin:</strong> Anda bebas mengedit seluruh
								informasi tempat ini dan perubahan akan diterapkan langsung
								{isClaimed ? " (termasuk tempat yang sudah diklaim)." : "."}
							</span>
						</div>
					) : isClaimed ? (
						<div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-accent-yellow/50 bg-yellow-soft px-4 py-3 text-xs font-medium text-yellow-text">
							<div className="flex items-start gap-2.5">
								<Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
								<span>
									{isOwner
										? "Tempat ini sudah diklaim atas akun Anda. Perubahan info menjadi tanggung jawab pemilik melalui halaman Usahamu."
										: "Tempat ini sudah diklaim oleh pemilik usaha sehingga informasi tempat menjadi tanggung jawab pemiliknya dan tidak dapat diubah oleh pengguna lain."}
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
								Tempat ini ditambahkan oleh kontributor lain. Perubahan info
								yang Anda ajukan akan dikirim sebagai{" "}
								<strong className="font-semibold text-foreground">
									Usulan Edit (Suggest Edit)
								</strong>{" "}
								untuk disetujui oleh Admin.
							</span>
						</div>
					) : (
						<div className="flex items-start gap-2.5 rounded-[10px] border border-primary/30 bg-primary-soft px-4 py-3 text-xs font-medium text-primary-hover">
							<CheckCircle2
								className="mt-0.5 size-4 shrink-0"
								aria-hidden="true"
							/>
							<span>
								Anda adalah pembuat tempat ini. Pembaruan informasi akan
								diterapkan langsung ke profil tempat.
							</span>
						</div>
					)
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

				{error ? (
					<div
						role="alert"
						className="rounded-[8px] border border-secondary-red/40 bg-red-soft px-4 py-3 text-sm font-medium text-red-text"
					>
						{error}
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
								<Input
									id={nameId}
									value={name}
									onChange={(e) => setName(e.target.value)}
								/>
							</div>

							<div className="space-y-1.5">
								<div className="flex items-center justify-between gap-2">
									<Label htmlFor={catId}>Kategori</Label>
									{changedFields.category ? (
										<Badge variant="default">Diubah</Badge>
									) : null}
								</div>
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
								<div className="flex items-center justify-between gap-2">
									<Label htmlFor={distId}>Kawasan</Label>
									{changedFields.district ? (
										<Badge variant="default">Diubah</Badge>
									) : null}
								</div>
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
						</>
					) : null}

					<div className="sm:col-span-2 space-y-1.5">
						<div className="flex items-center justify-between gap-2">
							<Label htmlFor={addrId}>Alamat / Patokan</Label>
							{changedFields.address ? (
								<Badge variant="default">Diubah</Badge>
							) : null}
						</div>
						<Input
							id={addrId}
							value={address}
							onChange={(e) => setAddress(e.target.value)}
						/>
					</div>

					<OpeningHoursField
						id={hoursId}
						label="Jam Buka"
						value={hours}
						error={hoursError}
						labelExtra={
							changedFields.hours ? (
								<Badge variant="default">Diubah</Badge>
							) : null
						}
						onChange={(nextValue, nextError) => {
							setHours(nextValue);
							setHoursError(nextError ?? null);
							if (error) setError(null);
						}}
						onBlurError={setHoursError}
					/>

					<PriceRangeField
						id={priceId}
						label="Kisaran Harga"
						value={price}
						error={priceError}
						labelExtra={
							changedFields.price ? (
								<Badge variant="default">Diubah</Badge>
							) : null
						}
						onChange={(nextValue) => {
							setPrice(nextValue);
							setPriceError(null);
							if (error) setError(null);
						}}
						onBlurError={setPriceError}
					/>

					<div className="sm:col-span-2">
						<WhatsappInputField
							id={phoneId}
							label="Nomor Kontak / WhatsApp"
							value={phoneSuffix}
							error={phoneError}
							labelExtra={
								changedFields.phone ? (
									<Badge variant="default">Diubah</Badge>
								) : null
							}
							onChange={(formatted, typingErr) => {
								setPhoneSuffix(formatted);
								setPhoneError(typingErr);
								if (error) setError(null);
							}}
							onBlurError={setPhoneError}
						/>
					</div>

					<div className="sm:col-span-2 space-y-1.5">
						<div className="flex items-center justify-between gap-2">
							<Label htmlFor={descId}>Deskripsi Tempat</Label>
							{changedFields.description ? (
								<Badge variant="default">Diubah</Badge>
							) : null}
						</div>
						<Textarea
							id={descId}
							rows={3}
							value={description}
							onChange={(e) => setDescription(e.target.value)}
						/>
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
							value={note}
							onChange={(e) => setNote(e.target.value)}
							placeholder="Contoh: Sekarang buka sampai pukul 22.00 WIB di akhir pekan."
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
						className="min-h-[92px]"
						titleClassName="font-semibold"
						onFilesSelected={handleFiles}
					/>

					{queuedPhotos.length > 0 ? (
						<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
							{queuedPhotos.map((src, idx) => (
								<div key={src} className="relative">
									<img
										src={src}
										alt={`Pratinjau foto baru ${idx + 1}`}
										width={240}
										height={150}
										className="aspect-[16/10] w-full rounded-[8px] border border-border object-cover"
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

				<div className="flex flex-wrap items-center justify-end gap-2 pt-2">
					{hasAnyChange ? (
						<Button type="button" variant="outline" onClick={handleReset}>
							<RotateCcw className="size-4" aria-hidden="true" />
							Reset
						</Button>
					) : null}
					<Button
						type="submit"
						size="lg"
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
