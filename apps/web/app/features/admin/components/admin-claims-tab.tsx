import { Check, FileCheck2, RotateCcw, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { ClearableSearchInput } from "~/components/shared/clearable-search-input";
import { LegalityDocumentDialog } from "~/components/shared/legality-document-dialog";
import { PlaceInfiniteFooter } from "~/components/shared/place-infinite-footer";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { useDebouncedValue } from "~/hooks/use-debounced-value";
import {
	useIncrementalReveal,
	useInfiniteList,
} from "~/hooks/use-infinite-list";
import type { BusinessClaim, ClaimStatus } from "~/lib/types";
import { cn } from "~/lib/utils";

type ClaimStatusFilter = "all" | ClaimStatus;

const STATUS_OPTIONS: Array<{ value: ClaimStatusFilter; label: string }> = [
	{ value: "all", label: "Semua" },
	{ value: "pending", label: "Menunggu" },
	{ value: "approved", label: "Disetujui" },
	{ value: "rejected", label: "Ditolak" },
];

const CLAIM_STATUS_BADGE: Record<
	ClaimStatus,
	{ variant: "default" | "destructive" | "yellow"; label: string }
> = {
	approved: { variant: "default", label: "Disetujui" },
	rejected: { variant: "destructive", label: "Ditolak" },
	pending: { variant: "yellow", label: "Menunggu Tinjauan" },
};

interface AdminClaimsTabProps {
	claims: BusinessClaim[];
	onReviewClaim: (
		claimId: string,
		decision: "approved" | "rejected",
		adminNote?: string,
	) => void;
}

export function AdminClaimsTab({ claims, onReviewClaim }: AdminClaimsTabProps) {
	const [claimNotes, setClaimNotes] = useState<Record<string, string>>({});
	const [keyword, setKeyword] = useState("");
	const debouncedKeyword = useDebouncedValue(keyword, 250);
	const [statusFilter, setStatusFilter] = useState<ClaimStatusFilter>("all");
	const [previewClaim, setPreviewClaim] = useState<BusinessClaim | null>(null);
	const listRef = useRef<HTMLUListElement>(null);

	const filteredClaims = useMemo(() => {
		const q = debouncedKeyword.trim().toLowerCase();
		return claims.filter((claim) => {
			if (statusFilter !== "all" && claim.status !== statusFilter) {
				return false;
			}
			if (q) {
				const haystack =
					`${claim.placeName} ${claim.claimantName} ${claim.claimantEmail} ${claim.businessRole} ${claim.evidenceSummary} ${claim.evidenceFileName ?? ""}`.toLowerCase();
				if (!haystack.includes(q)) return false;
			}
			return true;
		});
	}, [claims, debouncedKeyword, statusFilter]);

	const filterSignature = `${debouncedKeyword.trim()}|${statusFilter}`;
	const {
		visibleItems: visibleClaims,
		visibleCount,
		totalItems,
		isInitialLoading,
		isFetchingMore,
		error,
		sentinelRef,
		retry,
	} = useInfiniteList(filteredClaims, {
		filterKey: filterSignature,
		batchSize: 12,
		initialDelayMs: 0,
	});

	useIncrementalReveal(listRef, visibleClaims.length, filterSignature);

	const hasActiveFilters = keyword.trim().length > 0 || statusFilter !== "all";

	const handleReset = () => {
		setKeyword("");
		setStatusFilter("all");
	};

	return (
		<div className="space-y-5 pt-2">
			<div className="flex flex-col gap-3 border-b border-border pb-4">
				<ClearableSearchInput
					value={keyword}
					onChange={setKeyword}
					label="Cari pengajuan klaim"
					placeholder="Cari nama usaha, pengaju, atau email..."
				/>

				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex flex-wrap items-center gap-2">
						{STATUS_OPTIONS.map((opt) => {
							const active = statusFilter === opt.value;
							return (
								<button
									key={opt.value}
									type="button"
									aria-pressed={active}
									onClick={() => setStatusFilter(opt.value)}
									className={cn(
										"inline-flex min-h-9 items-center rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors",
										active
											? "border-primary bg-primary text-primary-foreground"
											: "border-border bg-card text-foreground hover:border-primary/60",
									)}
								>
									{opt.label}
								</button>
							);
						})}
					</div>

					<div className="flex flex-wrap items-center gap-2">
						<span className="text-sm text-muted-foreground">
							<strong className="font-semibold text-foreground tabular-nums">
								{filteredClaims.length}
							</strong>{" "}
							pengajuan ditemukan
						</span>
						{hasActiveFilters ? (
							<Button variant="ghost" size="sm" onClick={handleReset}>
								<RotateCcw className="size-3.5" aria-hidden="true" />
								Reset
							</Button>
						) : null}
					</div>
				</div>
			</div>

			{filteredClaims.length === 0 ? (
				<div className="border-t border-border py-14 text-center space-y-4">
					<h2 className="text-lg font-semibold text-foreground">
						{claims.length === 0
							? "Belum ada pengajuan klaim yang masuk"
							: "Tidak ada pengajuan klaim yang cocok dengan filter"}
					</h2>
					{hasActiveFilters ? (
						<Button variant="secondary" onClick={handleReset}>
							Tampilkan Semua Pengajuan
						</Button>
					) : null}
				</div>
			) : isInitialLoading && visibleClaims.length === 0 ? (
				<div
					role="status"
					aria-busy="true"
					aria-label="Memuat daftar pengajuan klaim"
					className="space-y-3 border-t border-border pt-4"
				>
					<div className="h-24 rounded-md bg-muted animate-pulse" />
					<div className="h-24 rounded-md bg-muted animate-pulse" />
					<div className="h-24 rounded-md bg-muted animate-pulse" />
				</div>
			) : (
				<>
					<ul
						ref={listRef}
						className="divide-y divide-border border-t border-border"
					>
						{visibleClaims.map((claim) => (
							<li key={claim.id} className="py-5 space-y-3.5">
								<div className="flex flex-wrap items-start justify-between gap-3">
									<div className="min-w-0 flex-1 space-y-1">
										<h2 className="text-lg font-semibold text-foreground">
											{claim.placeName}
										</h2>
										<p className="break-words text-xs text-muted-foreground">
											Pengaju:{" "}
											<strong className="text-foreground">
												{claim.claimantName}
											</strong>{" "}
											({claim.claimantEmail}) · {claim.businessRole} · WA{" "}
											{claim.whatsappNumber}
										</p>
									</div>
									<Badge variant={CLAIM_STATUS_BADGE[claim.status].variant}>
										{CLAIM_STATUS_BADGE[claim.status].label}
									</Badge>
								</div>

								<div className="space-y-2 border-l-2 border-border pl-3.5 py-0.5 text-sm text-foreground">
									<p className="break-words">Bukti: {claim.evidenceSummary}</p>
									{claim.evidenceFileName ? (
										<div className="flex flex-wrap items-center gap-2 text-xs">
											<span className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-primary/30 bg-primary-soft px-2.5 py-1 font-medium text-primary-hover">
												<FileCheck2
													className="size-3.5 shrink-0"
													aria-hidden="true"
												/>
												<span className="truncate">
													Surat Legalitas: {claim.evidenceFileName}
												</span>
											</span>
											<Button
												type="button"
												variant="outline"
												size="sm"
												onClick={() => setPreviewClaim(claim)}
											>
												Lihat Dokumen
											</Button>
										</div>
									) : (
										<p className="text-xs text-red-text">
											Belum ada surat legalitas terlampir.
										</p>
									)}
								</div>

								{claim.status === "pending" ? (
									<div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
										<label className="sr-only" htmlFor={`note-${claim.id}`}>
											Catatan keputusan untuk {claim.placeName}
										</label>
										<Input
											id={`note-${claim.id}`}
											type="text"
											value={claimNotes[claim.id] ?? ""}
											onChange={(e) =>
												setClaimNotes((prev) => ({
													...prev,
													[claim.id]: e.target.value,
												}))
											}
											placeholder="Catatan keputusan admin (opsional)..."
											className="flex-1"
										/>
										<div className="flex gap-2">
											<Button
												className="flex-1 sm:flex-initial"
												onClick={() =>
													onReviewClaim(
														claim.id,
														"approved",
														claimNotes[claim.id],
													)
												}
											>
												<Check className="size-4" aria-hidden="true" />
												Setujui Klaim
											</Button>
											<Button
												variant="destructive"
												className="flex-1 sm:flex-initial"
												onClick={() =>
													onReviewClaim(
														claim.id,
														"rejected",
														claimNotes[claim.id],
													)
												}
											>
												<X className="size-4" aria-hidden="true" />
												Tolak
											</Button>
										</div>
									</div>
								) : claim.adminNote ? (
									<p className="text-xs text-muted-foreground">
										Catatan keputusan: {claim.adminNote}
									</p>
								) : null}
							</li>
						))}
					</ul>

					<PlaceInfiniteFooter
						visibleCount={visibleCount}
						totalItems={totalItems}
						isInitialLoading={isInitialLoading}
						isFetchingMore={isFetchingMore}
						error={error}
						sentinelRef={sentinelRef}
						onRetry={retry}
						loadingLabel="Memuat pengajuan lainnya..."
					/>
				</>
			)}

			<LegalityDocumentDialog
				open={Boolean(previewClaim)}
				onOpenChange={(open) => {
					if (!open) setPreviewClaim(null);
				}}
				title={previewClaim?.placeName ?? ""}
				fileName={previewClaim?.evidenceFileName}
				fileUrl={previewClaim?.evidenceFileUrl}
			/>
		</div>
	);
}
