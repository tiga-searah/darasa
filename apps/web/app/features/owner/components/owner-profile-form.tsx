import { CheckCircle2, Save } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
	OpeningHoursField,
	PriceRangeField,
} from "~/components/shared/place-schedule-price-fields";
import { WhatsappInputField } from "~/components/shared/whatsapp-input-field";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import type { PlaceWithMetrics } from "~/context/darasa-store";
import { getErrorMessage } from "~/lib/error-messages";
import {
	parseOpeningHoursValue,
	parsePriceRangeValue,
	toEditableOpeningHours,
	toEditablePriceRange,
} from "~/lib/place-validation";
import {
	formatWhatsappAfter62,
	toStoredWhatsappNumber,
	validateWhatsappNumber,
} from "~/lib/whatsapp";

interface OwnerProfileFormValues {
	name: string;
	address: string;
	openingHours: string;
	priceRange: string;
	phoneSuffix: string;
	description: string;
}

interface OwnerProfileFormProps {
	place: PlaceWithMetrics;
	onSave: (updates: {
		name: string;
		address: string;
		openingHours: string;
		priceRange: string;
		phone: string;
		description: string;
	}) => Promise<void> | void;
}

function toOwnerFormDefaults(place: PlaceWithMetrics): OwnerProfileFormValues {
	return {
		name: place.name,
		address: place.address,
		openingHours: toEditableOpeningHours(place.openingHours),
		priceRange: toEditablePriceRange(place.priceRange),
		phoneSuffix: formatWhatsappAfter62(place.phone ?? ""),
		description: place.description,
	};
}

export function OwnerProfileForm({ place, onSave }: OwnerProfileFormProps) {
	const [formError, setFormError] = useState<string | null>(null);
	const [savedNotice, setSavedNotice] = useState<string | null>(null);

	const {
		control,
		register,
		reset,
		setError,
		clearErrors,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<OwnerProfileFormValues>({
		defaultValues: toOwnerFormDefaults(place),
	});

	const nameId = useId();
	const addrId = useId();
	const hoursId = useId();
	const priceId = useId();
	const phoneId = useId();
	const descId = useId();

	useEffect(() => {
		reset(toOwnerFormDefaults(place));
		setFormError(null);
	}, [place, reset]);

	const onSubmit = handleSubmit(async (values) => {
		if (values.name.trim().length < 3) {
			setFormError("Nama usaha minimal 3 karakter.");
			return;
		}
		if (values.address.trim().length < 6) {
			setFormError("Alamat usaha minimal 6 karakter.");
			return;
		}
		const hoursCheck = parseOpeningHoursValue(values.openingHours);
		if (hoursCheck.error) {
			setError("openingHours", { type: "manual", message: hoursCheck.error });
			setFormError(hoursCheck.error);
			return;
		}
		const priceCheck = parsePriceRangeValue(values.priceRange);
		if (priceCheck.error) {
			setError("priceRange", { type: "manual", message: priceCheck.error });
			setFormError(priceCheck.error);
			return;
		}

		const storedPhone = toStoredWhatsappNumber(values.phoneSuffix);
		if (storedPhone) {
			const waCheck = validateWhatsappNumber(storedPhone);
			if (!waCheck.valid) {
				const message =
					waCheck.error ?? "Masukkan nomor WhatsApp aktif yang valid.";
				setError("phoneSuffix", { type: "manual", message });
				setFormError(message);
				return;
			}
		}

		setFormError(null);
		setSavedNotice(null);
		clearErrors();
		try {
			await onSave({
				name: values.name.trim(),
				address: values.address.trim(),
				openingHours: hoursCheck.formatted,
				priceRange: priceCheck.formatted,
				phone: storedPhone,
				description: values.description.trim(),
			});
			setSavedNotice("Informasi profil usaha berhasil diperbarui.");
		} catch (err) {
			setFormError(
				getErrorMessage(
					err,
					"Gagal memperbarui profil usaha. Silakan coba lagi.",
				),
			);
		}
	});

	return (
		<section className="lg:col-span-5 space-y-4">
			<h2 className="text-lg font-bold text-foreground">
				Perbarui Informasi Usaha
			</h2>

			{savedNotice ? (
				<div
					role="status"
					className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary-soft px-3.5 py-2.5 text-xs font-semibold text-primary-hover"
				>
					<CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
					{savedNotice}
				</div>
			) : null}

			{formError ? (
				<div
					role="alert"
					className="rounded-md border border-secondary-red/40 bg-red-soft px-3.5 py-2.5 text-xs font-medium text-red-text"
				>
					{formError}
				</div>
			) : null}

			<form onSubmit={onSubmit} noValidate className="space-y-4">
				<div className="space-y-1.5">
					<Label htmlFor={nameId}>Nama usaha</Label>
					<Input id={nameId} type="text" required {...register("name")} />
				</div>

				<div className="space-y-1.5">
					<Label htmlFor={addrId}>Alamat usaha</Label>
					<Input id={addrId} type="text" required {...register("address")} />
				</div>

				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<Controller
						control={control}
						name="openingHours"
						render={({ field }) => (
							<OpeningHoursField
								id={hoursId}
								label="Jam buka"
								required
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
									if (formError) setFormError(null);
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
								label="Kisaran harga"
								required
								value={field.value}
								error={errors.priceRange?.message ?? null}
								onChange={(nextValue) => {
									field.onChange(nextValue);
									clearErrors("priceRange");
									if (formError) setFormError(null);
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
				</div>

				<Controller
					control={control}
					name="phoneSuffix"
					render={({ field }) => (
						<WhatsappInputField
							id={phoneId}
							label="Nomor kontak / WhatsApp"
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

				<div className="space-y-1.5">
					<Label htmlFor={descId}>Deskripsi usaha</Label>
					<Textarea id={descId} rows={3} {...register("description")} />
				</div>

				<Button type="submit" className="w-full" disabled={isSubmitting}>
					<Save className="size-4" aria-hidden="true" />
					{isSubmitting ? "Menyimpan..." : "Simpan Perubahan Profil"}
				</Button>
			</form>
		</section>
	);
}
