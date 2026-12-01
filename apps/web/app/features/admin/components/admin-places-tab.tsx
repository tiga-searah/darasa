import {
	ArrowUpDown,
	ChevronDown,
	FileCheck2,
	Funnel,
	Pencil,
	Star,
} from "lucide-react";
import { useCallback, useId, useMemo, useState } from "react";
import { Link } from "react-router";
import { ClearableSearchInput } from "~/components/shared/clearable-search-input";
import { ExploreActiveChips } from "~/components/shared/explore-active-chips";
import { ExploreFilterPanel } from "~/components/shared/explore-filter-panel";
import { LegalityDocumentDialog } from "~/components/shared/legality-document-dialog";
import { PlaceInfiniteFooter } from "~/components/shared/place-infinite-footer";
import { VerificationBadge } from "~/components/shared/verification-badge";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "~/components/ui/select";
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "~/components/ui/table";
import {
	DEFAULT_EXPLORE_FILTERS,
	type ExploreFilters,
	type ExploreSortOption,
	type PlaceWithMetrics,
} from "~/context/darasa-store";
import { SORT_LABELS } from "~/data/explore-filters";
import { useDebouncedValue } from "~/hooks/use-debounced-value";
import { useInfiniteList } from "~/hooks/use-infinite-list";
import { api } from "~/lib/api-client";
import { mapApiAdminPlaceWithMetrics } from "~/lib/api-mappers";
import {
	buildExplorePlaceQuery,
	countActiveExploreFilters,
	getExploreFilterSignature,
} from "~/lib/explore-filters";
import type { VerificationStatus } from "~/lib/types";
import { cn } from "~/lib/utils";

interface AdminPlacesTabProps {
	places: PlaceWithMetrics[];
	bookmarkedCount?: number;
	onSetPlaceVerification: (
		placeId: string,
		status: VerificationStatus,
	) => Promise<boolean | undefined> | boolean | undefined;
}

function LegalityDocumentChipButton({
	fileName,
	onClick,
}: {
	fileName: string;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-full border border-primary/30 bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary-hover hover:brightness-95"
		>
			<FileCheck2 className="size-3 shrink-0" aria-hidden="true" />
			<span className="truncate">Surat Legalitas: {fileName}</span>
		</button>
	);
}

function PlaceRatingReadout({
	averageRating,
	reviewCount,
}: {
	averageRating: number;
	reviewCount: number;
}) {
	return (
		<span className="inline-flex items-center gap-1 font-semibold text-foreground tabular-nums">
			<Star
				className="size-3.5 fill-accent-yellow text-accent-yellow"
				aria-hidden="true"
			/>
			{reviewCount > 0 ? averageRating.toFixed(1) : "Baru"}
			<span className="font-normal text-muted-foreground">({reviewCount})</span>
		</span>
	);
}

function PlaceActionButtons({
	place,
	onSetPlaceVerification,
	className,
}: {
	place: PlaceWithMetrics;
	onSetPlaceVerification: (placeId: string, status: VerificationStatus) => void;
	className?: string;
}) {
	return (
		<div className={cn("flex flex-wrap gap-2", className)}>
			<Button asChild variant="outline" size="sm">
				<Link to={`/admin/places/${place.slug}/edit`}>
					<Pencil className="size-3.5" aria-hidden="true" />
					Edit Info
				</Link>
			</Button>
			{place.legalityDocumentName &&
			place.verificationStatus !== "owner_verified" ? (
				<Button
					size="sm"
					onClick={() => onSetPlaceVerification(place.id, "owner_verified")}
				>
					Verifikasi Pemilik
				</Button>
			) : null}
			{place.verificationStatus === "unverified" ? (
				<Button
					variant={place.legalityDocumentName ? "secondary" : "default"}
					size="sm"
					onClick={() => onSetPlaceVerification(place.id, "community_verified")}
				>
					Verifikasi Komunitas
				</Button>
			) : null}
			{place.verificationStatus === "community_verified" ? (
				<Button
					variant="outline"
					size="sm"
					onClick={() => onSetPlaceVerification(place.id, "unverified")}
				>
					Reset
				</Button>
			) : null}
		</div>
	);
}

export function AdminPlacesTab({
	places,
	bookmarkedCount = 0,
	onSetPlaceVerification,
}: AdminPlacesTabProps) {
	const [filters, setFilters] = useState<ExploreFilters>(
		DEFAULT_EXPLORE_FILTERS,
	);
	const [filtersOpen, setFiltersOpen] = useState(false);
	const [previewPlace, setPreviewPlace] = useState<PlaceWithMetrics | null>(
		null,
	);
	const [statusOverrides, setStatusOverrides] = useState<
		Record<string, VerificationStatus>
	>({});

	const advancedPanelId = useId();
	const sortSelectId = useId();
	const debouncedKeyword = useDebouncedValue(filters.keyword, 300);

	const updateFilters = useCallback((partial: Partial<ExploreFilters>) => {
		setFilters((prev) => ({ ...prev, ...partial }));
	}, []);

	const handleReset = useCallback(() => {
		setFilters(DEFAULT_EXPLORE_FILTERS);
	}, []);

	const filterSignature = getExploreFilterSignature(filters, debouncedKeyword);

	const fetchAdminPlacesPage = useCallback(
		async ({
			page,
			limit,
			signal,
		}: {
			page: number;
			limit: number;
			signal: AbortSignal;
		}) => {
			const res = await api.admin.places(
				{
					status: "all",
					...buildExplorePlaceQuery(filters, debouncedKeyword, { page, limit }),
				},
				{ signal },
			);
			if (page === 1) {
				setStatusOverrides({});
			}
			return {
				data: res.data.map(mapApiAdminPlaceWithMetrics),
				meta: {
					...res.meta,
					totalPages: res.meta.total === 0 ? 0 : res.meta.totalPages,
				},
			};
		},
		[debouncedKeyword, filters],
	);

	const emptyPlaces = useMemo<PlaceWithMetrics[]>(() => [], []);
	const {
		visibleItems: fetchedPlaces,
		visibleCount,
		totalItems,
		isInitialLoading,
		isFetchingMore,
		error,
		sentinelRef,
		retry,
	} = useInfiniteList(emptyPlaces, {
		filterKey: filterSignature,
		batchSize: 18,
		fetchPage: fetchAdminPlacesPage,
	});

	const livePlacesById = useMemo(
		() => new Map(places.map((p) => [p.id, p])),
		[places],
	);

	const handleSetVerification = useCallback(
		async (placeId: string, status: VerificationStatus) => {
			const ok = await onSetPlaceVerification(placeId, status);
			if (ok !== false) {
				setStatusOverrides((prev) => ({ ...prev, [placeId]: status }));
			}
		},
		[onSetPlaceVerification],
	);

	const visiblePlaces = useMemo(
		() =>
			fetchedPlaces.map((item) => {
				const override = statusOverrides[item.id];
				const live = livePlacesById.get(item.id);
				const nextStatus =
					override ?? live?.verificationStatus ?? item.verificationStatus;
				return nextStatus !== item.verificationStatus
					? { ...item, verificationStatus: nextStatus }
					: item;
			}),
		[fetchedPlaces, livePlacesById, statusOverrides],
	);

	const activeAdvancedCount = countActiveExploreFilters(filters);

	const hasActiveFilters =
		filters.keyword.trim().length > 0 || activeAdvancedCount > 0;

	return (
		<div className="space-y-5 pt-2">
			<section
				aria-label="Pencarian, filter, dan pengurutan tempat admin"
				className="space-y-4 border-b border-border pb-4"
			>
				<div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
					<ClearableSearchInput
						value={filters.keyword}
						onChange={(keyword) => updateFilters({ keyword })}
						label="Cari tempat kuliner untuk moderasi"
						placeholder="Cari nama tempat, menu, atau kawasan..."
					/>

					<div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
						<Button
							type="button"
							variant={
								filtersOpen || activeAdvancedCount > 0 ? "default" : "outline"
							}
							aria-expanded={filtersOpen}
							aria-controls={advancedPanelId}
							aria-label={
								activeAdvancedCount > 0
									? `Filter (${activeAdvancedCount} aktif)`
									: "Filter kuliner"
							}
							onClick={() => setFiltersOpen((prev) => !prev)}
							className="relative h-11 w-full gap-2 rounded-[10px] px-3.5 sm:w-auto"
						>
							<Funnel className="size-4 shrink-0" aria-hidden="true" />
							<span>Filter</span>
							{activeAdvancedCount > 0 ? (
								<span
									className={cn(
										"inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
										filtersOpen || activeAdvancedCount > 0
											? "bg-primary-foreground/20 text-primary-foreground"
											: "bg-primary-soft text-primary-hover",
									)}
								>
									{activeAdvancedCount}
								</span>
							) : null}
							<ChevronDown
								className={cn(
									"size-4 shrink-0 transition-transform duration-200",
									filtersOpen ? "rotate-180" : "",
								)}
								aria-hidden="true"
							/>
						</Button>

						<div>
							<Label htmlFor={sortSelectId} className="sr-only">
								Urutkan hasil tempat kuliner
							</Label>
							<Select
								value={filters.sortBy}
								onValueChange={(val) =>
									updateFilters({ sortBy: val as ExploreSortOption })
								}
							>
								<SelectTrigger
									id={sortSelectId}
									hideChevron
									aria-label={`Urutkan hasil: ${SORT_LABELS[filters.sortBy]}`}
									title={`Urutkan: ${SORT_LABELS[filters.sortBy]}`}
									className={cn(
										"h-11 w-full justify-center gap-2 rounded-[10px] px-3 sm:w-11 sm:p-0",
										filters.sortBy !== "explore"
											? "border-primary bg-primary-soft text-primary-hover"
											: "bg-background text-foreground hover:bg-muted",
									)}
								>
									<ArrowUpDown className="size-4 shrink-0" aria-hidden="true" />
									<span className="truncate text-sm font-medium sm:sr-only">
										<SelectValue />
									</span>
								</SelectTrigger>
								<SelectContent align="end" className="min-w-50">
									{(
										Object.entries(SORT_LABELS) as Array<
											[ExploreSortOption, string]
										>
									).map(([value, label]) => (
										<SelectItem key={value} value={value}>
											{label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					</div>
				</div>

				<ExploreFilterPanel
					id={advancedPanelId}
					open={filtersOpen}
					filters={filters}
					bookmarkedCount={bookmarkedCount}
					hasActiveFilters={hasActiveFilters}
					onUpdateFilters={updateFilters}
					onDistrictChange={(district) => updateFilters({ district })}
					onReset={handleReset}
					onClose={() => setFiltersOpen(false)}
				/>
			</section>

			<ExploreActiveChips
				totalResults={totalItems}
				filters={filters}
				hasActiveFilters={hasActiveFilters}
				onUpdateFilters={updateFilters}
				onClearDistrict={() => updateFilters({ district: "all" })}
				onReset={handleReset}
				showViewModeToggle={false}
			/>

			{!isInitialLoading && totalItems === 0 ? (
				<div className="border-t border-border py-14 text-center space-y-4">
					<h2 className="text-lg font-semibold text-foreground">
						Tidak ada tempat kuliner yang cocok dengan filter
					</h2>
					<Button variant="secondary" onClick={handleReset}>
						Tampilkan Semua Tempat
					</Button>
				</div>
			) : isInitialLoading && visiblePlaces.length === 0 ? (
				<div
					role="status"
					aria-busy="true"
					aria-label="Memuat daftar tempat kuliner"
					className="space-y-2.5 border-t border-border pt-4"
				>
					<div className="h-12 rounded-md bg-muted animate-pulse" />
					<div className="h-12 rounded-md bg-muted animate-pulse" />
					<div className="h-12 rounded-md bg-muted animate-pulse" />
				</div>
			) : (
				<>
					<div className="border-t border-border">
						<ul className="divide-y divide-border md:hidden">
							{visiblePlaces.map((p) => (
								<li key={p.id} className="space-y-3 py-4">
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0 flex-1 space-y-1">
											<Link
												to={`/places/${p.slug}`}
												className="block truncate font-semibold text-foreground hover:text-primary hover:underline"
											>
												{p.name}
											</Link>
											<p className="truncate text-xs text-muted-foreground">
												{p.category} · {p.district}
											</p>
										</div>
										<VerificationBadge status={p.verificationStatus} />
									</div>

									<div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
										<PlaceRatingReadout
											averageRating={p.averageRating}
											reviewCount={p.reviewCount}
										/>
										{p.legalityDocumentName ? (
											<LegalityDocumentChipButton
												fileName={p.legalityDocumentName}
												onClick={() => setPreviewPlace(p)}
											/>
										) : null}
									</div>

									<PlaceActionButtons
										place={p}
										onSetPlaceVerification={handleSetVerification}
									/>
								</li>
							))}
						</ul>

						<div className="hidden md:block">
							<Table>
								<TableCaption className="sr-only">
									Daftar tempat kuliner dan status verifikasi Darasa
								</TableCaption>
								<TableHeader>
									<TableRow>
										<TableHead>Nama Tempat</TableHead>
										<TableHead>Kawasan</TableHead>
										<TableHead>Rating / Ulasan</TableHead>
										<TableHead>Status Saat Ini</TableHead>
										<TableHead className="text-right">
											Tindakan Verifikasi
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{visiblePlaces.map((p) => (
										<TableRow key={p.id}>
											<TableCell>
												<Link
													to={`/places/${p.slug}`}
													className="font-semibold text-foreground hover:text-primary hover:underline"
												>
													{p.name}
												</Link>
												<p className="text-xs text-muted-foreground">
													{p.category}
												</p>
												{p.legalityDocumentName ? (
													<div className="mt-1.5 flex flex-wrap items-center gap-1.5">
														<LegalityDocumentChipButton
															fileName={p.legalityDocumentName}
															onClick={() => setPreviewPlace(p)}
														/>
													</div>
												) : null}
											</TableCell>
											<TableCell className="text-muted-foreground">
												{p.district}
											</TableCell>
											<TableCell className="tabular-nums">
												<PlaceRatingReadout
													averageRating={p.averageRating}
													reviewCount={p.reviewCount}
												/>
											</TableCell>
											<TableCell>
												<VerificationBadge status={p.verificationStatus} />
											</TableCell>
											<TableCell>
												<PlaceActionButtons
													place={p}
													onSetPlaceVerification={handleSetVerification}
													className="justify-end"
												/>
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>
					</div>

					<PlaceInfiniteFooter
						visibleCount={visibleCount}
						totalItems={totalItems}
						isInitialLoading={isInitialLoading}
						isFetchingMore={isFetchingMore}
						error={error}
						sentinelRef={sentinelRef}
						onRetry={retry}
						loadingLabel="Memuat tempat lainnya..."
					/>
				</>
			)}

			<LegalityDocumentDialog
				open={Boolean(previewPlace)}
				onOpenChange={(open) => {
					if (!open) setPreviewPlace(null);
				}}
				title={previewPlace?.name ?? ""}
				fileName={previewPlace?.legalityDocumentName}
				fileUrl={previewPlace?.legalityDocumentUrl}
			/>
		</div>
	);
}
