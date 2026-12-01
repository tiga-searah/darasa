import { MapPin, RotateCcw } from "lucide-react";
import { useCallback, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { ActiveFilterChip } from "~/components/shared/active-filter-chip";
import { ClearableSearchInput } from "~/components/shared/clearable-search-input";
import { PlaceInfiniteFooter } from "~/components/shared/place-infinite-footer";
import { PlaceResultsList } from "~/components/shared/place-results-list";
import { ViewModeToggle } from "~/components/shared/view-mode-toggle";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "~/components/ui/select";
import { useDarasa } from "~/context/darasa-store";
import { BATANG_DISTRICTS } from "~/data/batang-places";
import { VERIFICATION_LABELS } from "~/data/explore-filters";
import { useDebouncedValue } from "~/hooks/use-debounced-value";
import {
	useIncrementalReveal,
	useInfiniteList,
} from "~/hooks/use-infinite-list";
import { api } from "~/lib/api-client";
import { mapApiPlaceListItem, toCategorySlug } from "~/lib/api-mappers";
import type { BatangDistrict } from "~/lib/types";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/hidden-gem";

export function meta(_args: Route.MetaArgs) {
	return [
		{ title: "Hidden Gems Batang | Darasa" },
		{
			name: "description",
			content:
				"Kuliner berkualitas di Kabupaten Batang dengan rating minimal 4.0 dan jumlah ulasan yang masih sedikit.",
		},
	];
}

export default function HiddenGemPage() {
	const { exploreFilters, setExploreFilters, resetExploreFilters } =
		useDarasa();
	const [keyword, setKeyword] = useState("");
	const districtId = useId();
	const gridRef = useRef<HTMLDivElement>(null);

	const {
		category: categoryFilter,
		district: districtFilter,
		verification: verificationFilter,
		viewMode,
	} = exploreFilters;
	const debouncedKeyword = useDebouncedValue(keyword, 300);

	const filterSignature = `${debouncedKeyword.trim()}|${categoryFilter}|${districtFilter}|${verificationFilter}`;

	const fetchHiddenGemPage = useCallback(
		async ({
			page,
			limit,
			signal,
		}: {
			page: number;
			limit: number;
			signal: AbortSignal;
		}) => {
			const res = await api.places.hiddenGems(
				{
					q: debouncedKeyword.trim() || undefined,
					category:
						categoryFilter !== "all"
							? toCategorySlug(categoryFilter)
							: undefined,
					district: districtFilter !== "all" ? districtFilter : undefined,
					verified:
						verificationFilter !== "all" ? verificationFilter : undefined,
					page,
					limit,
				},
				{ signal },
			);
			const data = res.data.map((item) => mapApiPlaceListItem(item));
			return {
				data,
				meta: {
					...res.meta,
					totalPages: res.meta.total === 0 ? 0 : res.meta.totalPages,
				},
			};
		},
		[debouncedKeyword, categoryFilter, districtFilter, verificationFilter],
	);

	const emptyPlaces = useMemo(() => [], []);

	const {
		visibleItems: visibleHiddenGems,
		visibleCount,
		totalItems,
		isInitialLoading,
		isFetchingMore,
		error,
		batchSize,
		sentinelRef,
		retry,
	} = useInfiniteList(emptyPlaces, {
		filterKey: filterSignature,
		batchSize: 18,
		fetchPage: fetchHiddenGemPage,
	});
	useIncrementalReveal(
		gridRef,
		visibleHiddenGems.length,
		`${filterSignature}|${viewMode}`,
	);

	const hasActiveFilters =
		keyword.trim().length > 0 ||
		categoryFilter !== "all" ||
		districtFilter !== "all" ||
		verificationFilter !== "all";

	const handleReset = () => {
		setKeyword("");
		resetExploreFilters();
	};

	return (
		<div className="space-y-6 pb-8">
			<section className="relative -mt-24 pt-26 pb-8 xl:-mt-24 xl:pt-26">
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-y-0 left-1/2 w-screen -translate-x-1/2 overflow-hidden"
				>
					<div className="absolute inset-0 bg-linear-to-b from-accent-yellow/30 via-yellow-soft/80 to-transparent" />
					<div className="absolute -top-16 left-1/4 h-44 w-80 -translate-x-1/2 rounded-full bg-accent-yellow/30 blur-3xl" />
				</div>
				<div className="relative max-w-2xl space-y-2">
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						<span className="text-yellow-text">Hidden Gems</span> Kuliner Batang
					</h1>
					<p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
						Kuliner berating minimal{" "}
						<strong className="font-semibold text-yellow-text">4,0</strong>{" "}
						dengan ulasan tertulis yang masih minim eksposur dan kunjungan.
					</p>
				</div>
			</section>

			<div className="space-y-5">
				<div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-center">
					<ClearableSearchInput
						value={keyword}
						onChange={setKeyword}
						label="Cari hidden gem kuliner"
						placeholder="Cari hidden gem, menu, atau kawasan..."
					/>

					<div className="flex items-center justify-between gap-2.5 sm:w-auto">
						<div className="flex min-w-0 flex-1 items-center gap-2 sm:w-55 sm:flex-none">
							<Label htmlFor={districtId} className="sr-only">
								Kawasan Batang
							</Label>
							<Select
								value={districtFilter}
								onValueChange={(val) =>
									setExploreFilters({ district: val as BatangDistrict | "all" })
								}
							>
								<SelectTrigger id={districtId} className="bg-background">
									<div className="flex min-w-0 flex-1 items-center gap-2">
										<MapPin
											className={cn(
												"size-4 shrink-0",
												districtFilter !== "all"
													? "text-primary"
													: "text-muted-foreground",
											)}
											aria-hidden="true"
										/>
										<SelectValue />
									</div>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="all">Semua Kawasan</SelectItem>
									{BATANG_DISTRICTS.map((d) => (
										<SelectItem key={d} value={d}>
											{d}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						<ViewModeToggle
							value={viewMode}
							onChange={(nextMode) => setExploreFilters({ viewMode: nextMode })}
						/>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<span
						aria-live="polite"
						aria-atomic="true"
						className="text-sm text-muted-foreground"
					>
						<strong className="font-semibold text-foreground tabular-nums">
							{totalItems}
						</strong>{" "}
						tempat ditemukan
					</span>

					{keyword.trim() ? (
						<ActiveFilterChip
							label={`“${keyword.trim()}”`}
							ariaLabel={`Hapus kata kunci ${keyword}`}
							tone="yellow"
							onClear={() => setKeyword("")}
						/>
					) : null}

					{categoryFilter !== "all" ? (
						<ActiveFilterChip
							label={categoryFilter}
							ariaLabel={`Hapus filter kategori ${categoryFilter}`}
							onClear={() => setExploreFilters({ category: "all" })}
						/>
					) : null}

					{districtFilter !== "all" ? (
						<ActiveFilterChip
							label={districtFilter}
							ariaLabel={`Hapus filter kawasan ${districtFilter}`}
							onClear={() => setExploreFilters({ district: "all" })}
						/>
					) : null}

					{verificationFilter !== "all" ? (
						<ActiveFilterChip
							label={VERIFICATION_LABELS[verificationFilter]}
							ariaLabel={`Hapus filter verifikasi ${VERIFICATION_LABELS[verificationFilter]}`}
							onClear={() => setExploreFilters({ verification: "all" })}
						/>
					) : null}

					{hasActiveFilters ? (
						<Button variant="ghost" size="sm" onClick={handleReset}>
							<RotateCcw className="size-3.5" aria-hidden="true" />
							Reset
						</Button>
					) : null}
				</div>

				{!isInitialLoading && totalItems === 0 ? (
					<div className="border-t border-border py-14 text-center space-y-4">
						<h2 className="text-lg font-semibold text-foreground">
							Belum ada hidden gems yang cocok dengan filter ini
						</h2>
						<p className="mx-auto max-w-md text-sm text-muted-foreground">
							Bantu warga menemukan warung atau kedai terbaik yang belum banyak
							dikenal dengan mengubah filter atau menambahkan tempat baru.
						</p>
						<div className="flex flex-wrap justify-center gap-3">
							<Button variant="secondary" onClick={handleReset}>
								Lihat Semua Hidden Gems
							</Button>
							<Button asChild>
								<Link to="/contribute/add-place">Tambah Tempat Kuliner</Link>
							</Button>
						</div>
					</div>
				) : (
					<>
						<PlaceResultsList
							places={visibleHiddenGems}
							mode="hidden-gem"
							viewMode={viewMode}
							containerRef={gridRef}
							isInitialLoading={isInitialLoading}
							skeletonCount={batchSize}
						/>
						<PlaceInfiniteFooter
							visibleCount={visibleCount}
							totalItems={totalItems}
							isInitialLoading={isInitialLoading}
							isFetchingMore={isFetchingMore}
							error={error}
							sentinelRef={sentinelRef}
							onRetry={retry}
						/>
					</>
				)}
			</div>
		</div>
	);
}
