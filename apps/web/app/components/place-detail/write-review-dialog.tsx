import { Star } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { Button } from "~/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "~/components/ui/dialog";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { REVIEW_MAX_LENGTH } from "~/data/contribute";
import { getErrorMessage } from "~/lib/error-messages";

const RATING_TEXT_LABELS = [
	"Kurang Memuaskan",
	"Cukup",
	"Enak",
	"Direkomendasikan",
	"Sangat Memuaskan",
] as const;

interface WriteReviewDialogProps {
	open: boolean;
	placeName: string;
	onOpenChange: (open: boolean) => void;
	onSubmitReview: (input: {
		rating: number;
		comment: string;
	}) => Promise<unknown>;
}

export function WriteReviewDialog({
	open,
	placeName,
	onOpenChange,
	onSubmitReview,
}: WriteReviewDialogProps) {
	const [rating, setRating] = useState(5);
	const [hoverRating, setHoverRating] = useState<number | null>(null);
	const [comment, setComment] = useState("");
	const [formError, setFormError] = useState<string | null>(null);

	const commentId = useId();
	const errorId = useId();

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		try {
			await onSubmitReview({
				rating,
				comment,
			});
			setFormError(null);
			setComment("");
			setRating(5);
			onOpenChange(false);
		} catch (err) {
			setFormError(
				getErrorMessage(err, "Gagal mengirim ulasan. Silakan coba lagi."),
			);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Ulas {placeName}</DialogTitle>
					<DialogDescription>
						Penilaian Anda terhubung ke akun untuk menjaga kualitas kurasi
						komunitas.
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleSubmit} noValidate className="space-y-4">
					{formError ? (
						<div
							id={errorId}
							role="alert"
							className="rounded-md border border-secondary-red/40 bg-red-soft px-3.5 py-2.5 text-sm font-medium text-red-text"
						>
							{formError}
						</div>
					) : null}

					<fieldset
						className="space-y-2"
						onMouseLeave={() => setHoverRating(null)}
					>
						<legend className="text-sm font-semibold text-foreground">
							Berikan Rating Bintang
						</legend>
						<div className="flex flex-wrap items-center gap-1.5">
							{[1, 2, 3, 4, 5].map((value) => {
								const activeLimit = hoverRating ?? rating;
								const isFilled = value <= activeLimit;

								return (
									<label
										key={value}
										onMouseEnter={() => setHoverRating(value)}
										className="relative inline-flex size-11 items-center justify-center rounded-md transition-transform duration-150 hover:scale-110 active:scale-95 focus-within:outline-2 focus-within:outline-ring"
									>
										<input
											type="radio"
											name="rating"
											value={value}
											checked={rating === value}
											onChange={() => setRating(value)}
											aria-label={`${value} bintang`}
											className="sr-only"
										/>
										<Star
											className={`size-8 transition-colors duration-150 ${
												isFilled
													? "fill-accent-yellow text-accent-yellow"
													: "text-border hover:text-accent-yellow/70"
											}`}
											aria-hidden="true"
										/>
									</label>
								);
							})}
							<span className="ml-2 text-sm font-medium text-muted-foreground">
								{RATING_TEXT_LABELS[(hoverRating ?? rating) - 1]}
							</span>
						</div>
					</fieldset>

					<div className="space-y-1.5">
						<div className="flex flex-wrap items-baseline justify-between gap-2">
							<Label htmlFor={commentId}>Ulasan tertulis</Label>
							<span className="text-xs tabular-nums text-muted-foreground">
								{comment.length.toLocaleString("id-ID")} /{" "}
								{REVIEW_MAX_LENGTH.toLocaleString("id-ID")} karakter
							</span>
						</div>
						<Textarea
							id={commentId}
							rows={4}
							maxLength={REVIEW_MAX_LENGTH}
							value={comment}
							onChange={(e) => {
								setComment(e.target.value);
								if (formError) setFormError(null);
							}}
							aria-invalid={Boolean(formError)}
							aria-describedby={formError ? errorId : undefined}
							placeholder="Ceritakan rasa makanan, harga, porsi, atau suasana warung..."
						/>
					</div>

					<DialogFooter>
						<Button variant="outline" onClick={() => onOpenChange(false)}>
							Batal
						</Button>
						<Button type="submit">Kirim Ulasan</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
