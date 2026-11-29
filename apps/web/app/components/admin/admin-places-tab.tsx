import {
	FileCheck2,
	MapPin,
	Pencil,
	RotateCcw,
	ShieldCheck,
	Star,
} from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Link } from "react-router";
import { ActiveFilterChip } from "~/components/active-filter-chip";
import { ClearableSearchInput } from "~/components/clearable-search-input";
import { LegalityDocumentDialog } from "~/components/legality-document-dialog";
import { PlaceInfiniteFooter } from "~/components/place-infinite-footer";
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
import { VerificationBadge } from "~/components/verification-badge";
import type { PlaceWithMetrics } from "~/context/darasa-store";
import { BATANG_DISTRICTS } from "~/data/batang-places";
import { VERIFICATION_LABELS } from "~/data/explore-filters";
import type { BatangDistrict, VerificationStatus } from "~/lib/types";
import { useDebouncedValue } from "~/lib/use-debounced-value";
import { useInfiniteList } from "~/lib/use-infinite-list";
import { cn } from "~/lib/utils";

interface AdminPlacesTabProps {
	places: PlaceWithMetrics[];
	onSetPlaceVerification: (placeId: string, status: VerificationStatus) => void;
}

const VERIFICATION_PRIORITY: Record<VerificationStatus, number> = {
	unverified: 0,
	community_verified: 1,
	owner_verified: 2,
};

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
			{place.verificationStatus !== "unverified" ? (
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
	onSetPlaceVerification,
}: AdminPlacesTabProps) {
	const [keyword, setKeyword] = useState("");
	const debouncedKeyword = useDebouncedValue(keyword, 250);
	const [districtFilter, setDistrictFilter] = useState<BatangDistrict | "all">(
		"all",
	);
	const [verificationFilter, setVerificationFilter] = useState<
		VerificationStatus | "all"
	>("all");
	const [previewPlace, setPreviewPlace] = useState<PlaceWithMetrics | null>(
		null,
	);

	const districtId = useId();
	const verifyId = useId();

	const filteredPlaces = useMemo(() => {
		const q = debouncedKeyword.trim().toLowerCase();
		return places
			.filter((p) => {
				if (q) {
					const haystack =
						`${p.name} ${p.category} ${p.district} ${p.address}`.toLowerCase();
					if (!haystack.includes(q)) return false;
				}
				if (districtFilter !== "all" && p.district !== districtFilter) {
					return false;
				}
				if (
					verificationFilter !== "all" &&
					p.verificationStatus !== verificationFilter
				) {
					return false;
				}
				return true;
			})
			.sort(
				(a, b) =>
					(VERIFICATION_PRIORITY[a.verificationStatus] ?? 0) -
					(VERIFICATION_PRIORITY[b.verificationStatus] ?? 0),
			);
	}, [places, debouncedKeyword, districtFilter, verificationFilter]);

	const filterSignature = `${debouncedKeyword.trim()}|${districtFilter}|${verificationFilter}`;
	const {
		visibleItems: visiblePlaces,
		visibleCount,
		totalItems,
		isInitialLoading,
		isFetchingMore,
		error,
		sentinelRef,
		retry,
	} = useInfiniteList(filteredPlaces, {
		filterKey: filterSignature,
		batchSize: 12,
		initialDelayMs: 0,
	});

	const hasActiveFilters =
		keyword.trim().length > 0 ||
		districtFilter !== "all" ||
		verificationFilter !== "all";

	const handleReset = () => {
		setKeyword("");
		setDistrictFilter("all");
		setVerificationFilter("all");
	};

	return (
		<div className="space-y-5 pt-2">
			<div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
				<ClearableSearchInput
					value={keyword}
					onChange={setKeyword}
					label="Cari tempat kuliner untuk moderasi"
					placeholder="Cari nama tempat, kategori, atau kawasan..."
				/>

				<div className="grid grid-cols-1 gap-2.5 sm:flex sm:items-center">
					<div className="sm:w-50">
						<Label htmlFor={districtId} className="sr-only">
							Filter kawasan
						</Label>
						<Select
							value={districtFilter}
							onValueChange={(val) =>
								setDistrictFilter(val as BatangDistrict | "all")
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

					<div className="sm:w-55">
						<Label htmlFor={verifyId} className="sr-only">
							Filter status verifikasi
						</Label>
						<Select
							value={verificationFilter}
							onValueChange={(val) =>
								setVerificationFilter(val as VerificationStatus | "all")
							}
						>
							<SelectTrigger id={verifyId} className="bg-background">
								<div className="flex min-w-0 flex-1 items-center gap-2">
									<ShieldCheck
										className={cn(
											"size-4 shrink-0",
											verificationFilter !== "all"
												? "text-primary"
												: "text-muted-foreground",
										)}
										aria-hidden="true"
									/>
									<SelectValue />
								</div>
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">Semua Status</SelectItem>
								<SelectItem value="owner_verified">
									Terverifikasi Pemilik
								</SelectItem>
								<SelectItem value="community_verified">
									Terverifikasi Komunitas
								</SelectItem>
								<SelectItem value="unverified">Belum Terverifikasi</SelectItem>
							</SelectContent>
						</Select>
					</div>
				</div>
			</div>

			<div className="flex flex-wrap items-center gap-2">
				<span className="text-sm text-muted-foreground">
					<strong className="font-semibold text-foreground tabular-nums">
						{filteredPlaces.length}
					</strong>{" "}
					tempat ditemukan
				</span>

				{keyword.trim() ? (
					<ActiveFilterChip
						label={`“${keyword.trim()}”`}
						ariaLabel={`Hapus kata kunci ${keyword}`}
						onClear={() => setKeyword("")}
					/>
				) : null}

				{districtFilter !== "all" ? (
					<ActiveFilterChip
						label={districtFilter}
						ariaLabel={`Hapus filter kawasan ${districtFilter}`}
						onClear={() => setDistrictFilter("all")}
					/>
				) : null}

				{verificationFilter !== "all" ? (
					<ActiveFilterChip
						label={VERIFICATION_LABELS[verificationFilter]}
						ariaLabel={`Hapus filter verifikasi ${VERIFICATION_LABELS[verificationFilter]}`}
						onClear={() => setVerificationFilter("all")}
					/>
				) : null}

				{hasActiveFilters ? (
					<Button variant="ghost" size="sm" onClick={handleReset}>
						<RotateCcw className="size-3.5" aria-hidden="true" />
						Reset
					</Button>
				) : null}
			</div>

			{filteredPlaces.length === 0 ? (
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
										<div className="min-w-0 space-y-1">
											<Link
												to={`/places/${p.slug}`}
												className="block truncate font-semibold text-foreground hover:text-primary hover:underline"
											>
												{p.name}
											</Link>
											<p className="text-xs text-muted-foreground">
												{p.category} · {p.district}
											</p>
										</div>
										<VerificationBadge status={p.verificationStatus} />
									</div>

									<div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
										<span className="inline-flex items-center gap-1 font-semibold text-foreground tabular-nums">
											<Star
												className="size-3.5 fill-accent-yellow text-accent-yellow"
												aria-hidden="true"
											/>
											{p.reviewCount > 0 ? p.averageRating.toFixed(1) : "Baru"}
											<span className="font-normal text-muted-foreground">
												({p.reviewCount})
											</span>
										</span>
										{p.legalityDocumentName ? (
											<button
												type="button"
												onClick={() => setPreviewPlace(p)}
												className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary-hover hover:brightness-95"
											>
												<FileCheck2 className="size-3" aria-hidden="true" />
												Surat Legalitas: {p.legalityDocumentName}
											</button>
										) : null}
									</div>

									<PlaceActionButtons
										place={p}
										onSetPlaceVerification={onSetPlaceVerification}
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
														<button
															type="button"
															onClick={() => setPreviewPlace(p)}
															className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary-hover hover:brightness-95"
														>
															<FileCheck2
																className="size-3"
																aria-hidden="true"
															/>
															Surat Legalitas: {p.legalityDocumentName}
														</button>
													</div>
												) : null}
											</TableCell>
											<TableCell className="text-muted-foreground">
												{p.district}
											</TableCell>
											<TableCell className="tabular-nums">
												<span className="inline-flex items-center gap-1 font-semibold text-foreground">
													<Star
														className="size-3.5 fill-accent-yellow text-accent-yellow"
														aria-hidden="true"
													/>
													{p.reviewCount > 0
														? p.averageRating.toFixed(1)
														: "Baru"}
													<span className="font-normal text-muted-foreground">
														({p.reviewCount})
													</span>
												</span>
											</TableCell>
											<TableCell>
												<VerificationBadge status={p.verificationStatus} />
											</TableCell>
											<TableCell>
												<PlaceActionButtons
													place={p}
													onSetPlaceVerification={onSetPlaceVerification}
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
