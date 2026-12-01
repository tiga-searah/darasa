import { Star } from "lucide-react";
import { useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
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

interface WriteReviewDialogValues {
	rating: number;
	comment: string;
}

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
	const [hoverRating, setHoverRating] = useState<number | null>(null);
	const [formError, setFormError] = useState<string | null>(null);

	const {
		control,
		register,
		handleSubmit,
		reset,
		formState: { isSubmitting },
	} = useForm<WriteReviewDialogValues>({
		defaultValues: { rating: 5, comment: "" },
	});

	const commentValue = useWatch({ control, name: "comment" }) ?? "";
	const commentId = useId();
	const errorId = useId();

	const onSubmit = handleSubmit(async (values) => {
		try {
			await onSubmitReview({
				rating: values.rating,
				comment: values.comment,
			});
			setFormError(null);
			reset({ rating: 5, comment: "" });
			onOpenChange(false);
		} catch (err) {
			setFormError(
				getErrorMessage(err, "Gagal mengirim ulasan. Silakan coba lagi."),
			);
		}
	});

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

				<form onSubmit={onSubmit} noValidate className="space-y-4">
					{formError ? (
						<div
							id={errorId}
							role="alert"
							className="rounded-md border border-secondary-red/40 bg-red-soft px-3.5 py-2.5 text-sm font-medium text-red-text"
						>
							{formError}
						</div>
					) : null}

					<Controller
						control={control}
						name="rating"
						render={({ field }) => {
							const activeLimit = hoverRating ?? field.value;
							return (
								<fieldset
									className="space-y-2"
									onMouseLeave={() => setHoverRating(null)}
								>
									<legend className="text-sm font-semibold text-foreground">
										Berikan Rating Bintang
									</legend>
									<div className="flex flex-wrap items-center gap-1.5">
										{[1, 2, 3, 4, 5].map((value) => {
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
														checked={field.value === value}
														onChange={() => field.onChange(value)}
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
											{RATING_TEXT_LABELS[activeLimit - 1]}
										</span>
									</div>
								</fieldset>
							);
						}}
					/>

					<div className="space-y-1.5">
						<div className="flex flex-wrap items-baseline justify-between gap-2">
							<Label htmlFor={commentId}>Ulasan tertulis</Label>
							<span className="text-xs tabular-nums text-muted-foreground">
								{commentValue.length.toLocaleString("id-ID")} /{" "}
								{REVIEW_MAX_LENGTH.toLocaleString("id-ID")} karakter
							</span>
						</div>
						<Textarea
							id={commentId}
							rows={4}
							maxLength={REVIEW_MAX_LENGTH}
							aria-invalid={Boolean(formError)}
							aria-describedby={formError ? errorId : undefined}
							placeholder="Ceritakan rasa makanan, harga, porsi, atau suasana warung..."
							{...register("comment", {
								onChange: () => {
									if (formError) setFormError(null);
								},
							})}
						/>
					</div>

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
							disabled={isSubmitting}
						>
							Batal
						</Button>
						<Button type="submit" disabled={isSubmitting}>
							{isSubmitting ? "Mengirim..." : "Kirim Ulasan"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
