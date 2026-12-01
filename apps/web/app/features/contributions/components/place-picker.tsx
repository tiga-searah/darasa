import { Check, MapPin, MapPinPlus, Search, Star, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Button } from "~/components/ui/button";
import { Image } from "~/components/ui/image";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import type { PlaceWithMetrics } from "~/context/darasa-store";
import { useDebouncedValue } from "~/hooks/use-debounced-value";
import { cn } from "~/lib/utils";

interface PlacePickerProps {
	places: PlaceWithMetrics[];
	selectedPlaceId: string;
	onSelectPlace: (placeId: string) => void;
	label: string;
	helperText?: string;
	emptyTitle?: string;
	emptyDescription?: string;
	onRequestAddNewPlace?: (prefillName: string) => void;
	renderPlaceMeta?: (place: PlaceWithMetrics) => string;
	listClassName?: string;
}

export function PlacePicker({
	places,
	selectedPlaceId,
	onSelectPlace,
	label,
	helperText,
	emptyTitle = "Belum ada tempat kuliner terdaftar",
	emptyDescription = "Tambahkan tempat pertama agar warga bisa memberi ulasan dan foto.",
	onRequestAddNewPlace,
	renderPlaceMeta,
	listClassName,
}: PlacePickerProps) {
	const [query, setQuery] = useState("");
	const debouncedQuery = useDebouncedValue(query, 250);
	const searchId = useId();
	const listboxId = useId();

	const filteredPlaces = useMemo(() => {
		const published = places.filter((p) => p.status !== "archived");
		const q = debouncedQuery.trim().toLowerCase();
		if (!q) return published;
		return published.filter((p) => {
			const haystack =
				`${p.name} ${p.district} ${p.category} ${p.address}`.toLowerCase();
			return haystack.includes(q);
		});
	}, [places, debouncedQuery]);

	return (
		<div className="space-y-3">
			<Label htmlFor={searchId}>{label}</Label>

			{helperText ? (
				<p className="text-xs text-muted-foreground">{helperText}</p>
			) : null}

			<div className="relative">
				<Search
					className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
					aria-hidden="true"
				/>
				<Input
					id={searchId}
					type="search"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder="Cari nama warung, menu, atau kawasan di Batang..."
					aria-controls={listboxId}
					className="pl-10 pr-12"
				/>
				{query.trim().length > 0 ? (
					<button
						type="button"
						onClick={() => setQuery("")}
						aria-label="Hapus pencarian tempat"
						className="absolute right-0.5 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-muted hover:text-foreground"
					>
						<X className="size-4" aria-hidden="true" />
					</button>
				) : null}
			</div>

			{places.length === 0 ? (
				<div className="border-t border-border py-8 text-center space-y-3">
					<p className="text-sm font-medium text-foreground">{emptyTitle}</p>
					<p className="text-xs text-muted-foreground">{emptyDescription}</p>
					{onRequestAddNewPlace ? (
						<Button
							type="button"
							className="min-h-11"
							onClick={() => onRequestAddNewPlace("")}
						>
							<MapPinPlus className="size-4" aria-hidden="true" />
							Tambah Tempat Baru
						</Button>
					) : null}
				</div>
			) : filteredPlaces.length === 0 ? (
				<div className="border-t border-border py-8 text-center space-y-3">
					<p className="text-sm font-medium text-foreground">
						Tidak ada tempat cocok untuk "{query.trim()}"
					</p>
					<p className="text-xs text-muted-foreground">
						Coba kata kunci lain atau daftarkan langsung tempat ini ke peta
						Darasa.
					</p>
					<div className="flex flex-wrap items-center justify-center gap-2">
						<Button
							type="button"
							variant="outline"
							className="min-h-11"
							onClick={() => setQuery("")}
						>
							Reset Pencarian
						</Button>
						{onRequestAddNewPlace ? (
							<Button
								type="button"
								className="min-h-11 max-w-full"
								onClick={() => onRequestAddNewPlace(query.trim())}
							>
								<MapPinPlus className="size-4 shrink-0" aria-hidden="true" />
								<span className="truncate">
									Tambahkan &ldquo;{query.trim()}&rdquo;
								</span>
							</Button>
						) : null}
					</div>
				</div>
			) : (
				<div
					id={listboxId}
					className={cn(
						"max-h-65 divide-y divide-border overflow-y-auto overscroll-contain border-t border-border",
						listClassName,
					)}
				>
					{filteredPlaces.map((place) => {
						const isSelected = place.id === selectedPlaceId;
						const customMeta = renderPlaceMeta ? renderPlaceMeta(place) : null;
						return (
							<button
								key={place.id}
								type="button"
								aria-pressed={isSelected}
								onClick={() => onSelectPlace(place.id)}
								className={cn(
									"flex w-full min-h-15 items-center gap-3 px-2 py-3 text-left transition-colors",
									isSelected ? "bg-primary-soft/50" : "hover:bg-muted/45",
								)}
							>
								<Image
									src={place.photos[0] ?? "/images/megono-batang.svg"}
									alt=""
									width={44}
									height={44}
									className="size-11 shrink-0 rounded-[6px] border border-border object-cover bg-muted"
								/>
								<div className="min-w-0 flex-1 space-y-0.5">
									<p className="truncate text-xs font-semibold text-foreground">
										{place.name}
									</p>
									<p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
										<MapPin
											className="size-3 shrink-0 text-primary"
											aria-hidden="true"
										/>
										<span className="truncate">{place.district}</span>
										<span aria-hidden="true">·</span>
										<span className="inline-flex items-center gap-0.5 tabular-nums">
											<Star
												className="size-3 fill-accent-yellow text-accent-yellow"
												aria-hidden="true"
											/>
											{place.reviewCount > 0
												? place.averageRating.toFixed(1)
												: "Baru"}
										</span>
									</p>
									{customMeta ? (
										<p className="truncate text-[11px] font-medium text-primary-hover">
											{customMeta}
										</p>
									) : null}
								</div>
								<span
									aria-hidden="true"
									className={cn(
										"inline-flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
										isSelected
											? "border-primary bg-primary text-primary-foreground"
											: "border-input bg-card",
									)}
								>
									{isSelected ? <Check className="size-3" /> : null}
								</span>
							</button>
						);
					})}
				</div>
			)}
		</div>
	);
}
