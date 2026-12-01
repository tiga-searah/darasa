import { CheckCircle2, MessageSquarePlus, Star } from "lucide-react";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import type { PlaceWithMetrics } from "~/context/darasa-store";
import { RATING_LABELS, REVIEW_MAX_LENGTH } from "~/data/contribute";
import { getErrorMessage } from "~/lib/error-messages";
import { cn } from "~/lib/utils";
import { PlacePicker } from "./place-picker";

interface WriteReviewFormValues {
	comment: string;
}

interface WriteReviewFormProps {
	places: PlaceWithMetrics[];
	hasRegisteredPlaces?: boolean;
	selectedPlaceId: string;
	onSelectPlace: (placeId: string) => void;
	rating: number;
	onChangeRating: (rating: number) => void;
	onSubmitReview: (input: {
		placeId: string;
		rating: number;
		comment: string;
	}) => Promise<unknown>;
	onRequestAddNewPlace: (prefillName: string) => void;
}

const IMPRESSION_TAGS = [
	"Porsi mengenyangkan",
	"Harga ramah di kantong",
	"Pelayanan ramah",
	"Bumbu terasa khas",
	"Tempat bersih & nyaman",
	"Parkir mudah",
];

export function WriteReviewForm({
	places,
	hasRegisteredPlaces = places.length > 0,
	selectedPlaceId,
	onSelectPlace,
	rating,
	onChangeRating,
	onSubmitReview,
	onRequestAddNewPlace,
}: WriteReviewFormProps) {
	const [hoverRating, setHoverRating] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [successPlace, setSuccessPlace] = useState<{
		name: string;
		slug: string;
	} | null>(null);

	const {
		control,
		register,
		getValues,
		setValue,
		reset,
		handleSubmit,
		formState: { isSubmitting },
	} = useForm<WriteReviewFormValues>({
		defaultValues: { comment: "" },
	});

	const commentValue = useWatch({ control, name: "comment" }) ?? "";
	const commentId = useId();

	const selectedPlace =
		places.find((p) => p.id === selectedPlaceId) ?? places[0];

	const handleAddImpressionTag = (tag: string) => {
		setSuccessPlace(null);
		const current = getValues("comment");
		const trimmed = current.trim();
		if (trimmed.toLowerCase().includes(tag.toLowerCase())) return;
		const next = trimmed ? `${trimmed}, ${tag.toLowerCase()}` : `${tag}. `;
		if (next.length <= REVIEW_MAX_LENGTH) {
			setValue("comment", next, { shouldDirty: true });
		}
	};

	const onSubmit = handleSubmit(async (values) => {
		if (!selectedPlace) {
			setError("Pilih tempat kuliner terlebih dahulu.");
			return;
		}
		try {
			await onSubmitReview({
				placeId: selectedPlace.id,
				rating,
				comment: values.comment,
			});
			setError(null);
			reset({ comment: "" });
			onChangeRating(5);
			setSuccessPlace({ name: selectedPlace.name, slug: selectedPlace.slug });
		} catch (err) {
			setError(
				getErrorMessage(err, "Gagal menerbitkan ulasan. Silakan coba lagi."),
			);
		}
	});

	const displayedRating = hoverRating ?? rating;

	return (
		<form
			onSubmit={onSubmit}
			noValidate
			className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10"
		>
			<div className="lg:col-span-5 space-y-4">
				<PlacePicker
					places={places}
					selectedPlaceId={selectedPlace?.id ?? ""}
					onSelectPlace={(id) => {
						onSelectPlace(id);
						setSuccessPlace(null);
					}}
					label="Pilih tempat yang ingin diulas"
					emptyTitle={
						hasRegisteredPlaces ? "Semua tempat sudah Anda ulas" : undefined
					}
					emptyDescription={
						hasRegisteredPlaces
							? "Setiap akun maksimal memberi 1 ulasan per tempat. Tambahkan tempat baru jika ingin mengulas warung lain."
							: undefined
					}
					onRequestAddNewPlace={onRequestAddNewPlace}
					renderPlaceMeta={(p) => `${p.reviewCount} ulasan`}
					listClassName="lg:max-h-105"
				/>
			</div>

			<div className="lg:col-span-7 space-y-6">
				<div className="space-y-1">
					<h2 className="text-lg font-bold text-foreground">
						Tulis Ulasan Pengunjung
					</h2>
					<p className="text-xs sm:text-sm text-muted-foreground">
						Ceritakan rasa hidangan, porsi, kisaran harga, dan suasana tempat
						yang Anda kunjungi.
					</p>
				</div>

				{successPlace ? (
					<div
						role="status"
						className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-primary/30 bg-primary-soft px-4 py-3 text-sm text-primary-hover"
					>
						<div className="flex items-center gap-2 font-medium">
							<CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
							<span>
								Ulasan untuk "{successPlace.name}" berhasil diterbitkan.
							</span>
						</div>
						<Link
							to={`/places/${successPlace.slug}`}
							className="text-xs font-semibold underline underline-offset-4"
						>
							Lihat di halaman tempat
						</Link>
					</div>
				) : null}

				{error ? (
					<div
						role="alert"
						className="rounded-md border border-secondary-red/40 bg-red-soft px-4 py-3 text-sm font-medium text-red-text"
					>
						{error}
					</div>
				) : null}

				<fieldset
					className="space-y-2 border-0 p-0 m-0"
					onMouseLeave={() => setHoverRating(null)}
				>
					<legend className="text-sm font-medium text-foreground">
						Beri rating keseluruhan
					</legend>
					<div className="flex flex-wrap items-center gap-2">
						<div className="flex items-center gap-1">
							{[1, 2, 3, 4, 5].map((star) => {
								const isFilled = star <= displayedRating;
								return (
									<button
										key={star}
										type="button"
										onMouseEnter={() => setHoverRating(star)}
										onClick={() => onChangeRating(star)}
										aria-label={`Beri ${star} bintang (${RATING_LABELS[star]})`}
										aria-pressed={rating === star}
										className="inline-flex size-11 items-center justify-center rounded-md transition-transform duration-150 hover:scale-105 active:scale-95"
									>
										<Star
											className={cn(
												"size-8 transition-colors duration-150",
												isFilled
													? "fill-accent-yellow text-accent-yellow"
													: "text-border hover:text-accent-yellow/70",
											)}
											aria-hidden="true"
										/>
									</button>
								);
							})}
						</div>
						<span className="rounded-[6px] bg-yellow-soft px-2.5 py-1 text-xs font-semibold text-yellow-text tabular-nums">
							{displayedRating} / 5 · {RATING_LABELS[displayedRating]}
						</span>
					</div>
				</fieldset>

				<div className="space-y-2.5">
					<div className="flex flex-wrap items-baseline justify-between gap-2">
						<Label htmlFor={commentId}>Detail pengalaman Anda</Label>
						<span className="text-xs tabular-nums text-muted-foreground">
							{commentValue.length.toLocaleString("id-ID")} /{" "}
							{REVIEW_MAX_LENGTH.toLocaleString("id-ID")} karakter
						</span>
					</div>

					<div className="flex flex-wrap gap-1.5">
						{IMPRESSION_TAGS.map((tag) => (
							<button
								key={tag}
								type="button"
								onClick={() => handleAddImpressionTag(tag)}
								className="min-h-11 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary-hover"
							>
								+ {tag}
							</button>
						))}
					</div>

					<Textarea
						id={commentId}
						rows={4}
						maxLength={REVIEW_MAX_LENGTH}
						placeholder="Ceritakan menu yang Anda pesan, rasa, porsi, dan jam kunjungan terbaik..."
						{...register("comment")}
					/>
				</div>

				<div className="flex justify-end pt-2">
					<Button
						type="submit"
						size="lg"
						className="w-full sm:w-auto"
						disabled={!selectedPlace || isSubmitting}
					>
						<MessageSquarePlus className="size-4" aria-hidden="true" />
						{isSubmitting ? "Menerbitkan..." : "Terbitkan Ulasan"}
					</Button>
				</div>
			</div>
		</form>
	);
}
