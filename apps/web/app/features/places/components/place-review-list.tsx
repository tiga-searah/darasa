import { ThumbsUp, Trash2 } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { PlaceInfiniteFooter } from "~/components/shared/place-infinite-footer";
import { ReviewCardItem } from "~/components/shared/review-card-item";
import { ReviewListSkeleton } from "~/components/shared/review-list-skeleton";
import { Button } from "~/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "~/components/ui/dialog";
import {
	useIncrementalReveal,
	useInfiniteList,
} from "~/hooks/use-infinite-list";
import { api } from "~/lib/api-client";
import { mapApiReview } from "~/lib/api-mappers";
import type { ReviewItem } from "~/lib/types";
import { cn } from "~/lib/utils";

interface PlaceReviewListProps {
	placeId: string;
	totalReviewCount: number;
	refreshKey?: number;
	ratingFilter: number | null;
	onClearFilter: () => void;
	isReviewLiked: (reviewId: string, fallbackLiked?: boolean) => boolean;
	getReviewLikeCount: (reviewId: string, fallbackCount?: number) => number;
	onToggleReviewLike: (
		reviewId: string,
		fallback?: { liked?: boolean; likeCount?: number },
	) => void;
	currentUserId?: string;
	currentUserAvatarUrl?: string | null;
	canDeleteAnyReview?: boolean;
	onDeleteReview?: (reviewId: string) => void;
}

export function PlaceReviewList({
	placeId,
	totalReviewCount,
	refreshKey = 0,
	ratingFilter,
	onClearFilter,
	isReviewLiked,
	getReviewLikeCount,
	onToggleReviewLike,
	currentUserId,
	currentUserAvatarUrl,
	canDeleteAnyReview = false,
	onDeleteReview,
}: PlaceReviewListProps) {
	const listRef = useRef<HTMLUListElement>(null);
	const [pendingDeleteReview, setPendingDeleteReview] =
		useState<ReviewItem | null>(null);

	const emptyReviews = useMemo(() => [], []);

	const fetchReviewsPage = useCallback(
		async ({
			page,
			limit,
			signal,
		}: {
			page: number;
			limit: number;
			signal: AbortSignal;
		}) => {
			const res = await api.places.reviews(
				placeId,
				{
					page,
					limit,
					rating: ratingFilter ?? undefined,
				},
				{ signal },
			);
			const data = res.data.map(mapApiReview);
			return {
				data,
				meta: {
					...res.meta,
					totalPages: res.meta.total === 0 ? 0 : res.meta.totalPages,
				},
			};
		},
		[placeId, ratingFilter],
	);

	const filterSignature = `${placeId}|${ratingFilter ?? "all"}|${refreshKey}`;

	const {
		visibleItems: visibleReviews,
		visibleCount,
		totalItems,
		isInitialLoading,
		isFetchingMore,
		error,
		batchSize,
		sentinelRef,
		retry,
	} = useInfiniteList(emptyReviews, {
		filterKey: filterSignature,
		fetchPage: fetchReviewsPage,
	});

	useIncrementalReveal(listRef, visibleReviews.length, filterSignature);

	return (
		<div className="space-y-4">
			<h2 className="text-lg font-bold text-foreground">
				Ulasan Komunitas (
				{ratingFilter === null
					? totalReviewCount
					: `${totalItems} dari ${totalReviewCount}`}
				)
			</h2>

			{totalReviewCount === 0 &&
			!isInitialLoading &&
			visibleReviews.length === 0 ? (
				<div className="py-10 text-center space-y-2">
					<h3 className="text-base font-semibold text-foreground">
						Belum ada ulasan untuk tempat ini
					</h3>
					<p className="text-sm text-muted-foreground">
						Jadilah kontributor pertama yang membagikan pengalaman rasa dan
						harga di sini.
					</p>
				</div>
			) : !isInitialLoading && visibleReviews.length === 0 ? (
				<div className="py-10 text-center space-y-3">
					<h3 className="text-base font-semibold text-foreground">
						Belum ada ulasan dengan rating {ratingFilter} bintang
					</h3>
					<p className="text-sm text-muted-foreground">
						Pilih filter bintang lain atau tampilkan semua ulasan komunitas.
					</p>
					<Button
						type="button"
						variant="secondary"
						size="sm"
						onClick={onClearFilter}
					>
						Tampilkan Semua Ulasan
					</Button>
				</div>
			) : isInitialLoading && visibleReviews.length === 0 ? (
				<ReviewListSkeleton
					count={Math.min(batchSize, Math.max(1, totalReviewCount))}
				/>
			) : (
				<>
					<ul ref={listRef} className="divide-y divide-border">
						{visibleReviews.map((rev) => {
							const liked = isReviewLiked(rev.id, rev.liked);
							const likeCount = getReviewLikeCount(rev.id, rev.likeCount);
							const resolvedReview =
								currentUserId &&
								rev.userId === currentUserId &&
								currentUserAvatarUrl !== undefined
									? { ...rev, authorAvatarUrl: currentUserAvatarUrl }
									: rev;
							return (
								<ReviewCardItem
									key={rev.id}
									review={resolvedReview}
									beforeReply={
										<div className="flex items-center justify-between gap-3 pt-0.5">
											<button
												type="button"
												onClick={() =>
													onToggleReviewLike(rev.id, {
														liked: rev.liked,
														likeCount: rev.likeCount,
													})
												}
												aria-pressed={liked}
												aria-label={
													liked
														? `Batal suka ulasan ${rev.authorName}`
														: `Suka ulasan ${rev.authorName}`
												}
												className={cn(
													"group/like inline-flex items-center gap-1.5 bg-transparent p-0 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
													liked
														? "text-primary"
														: "text-muted-foreground hover:text-primary",
												)}
											>
												<ThumbsUp
													className={cn(
														"size-4 transition-[color,transform,fill] duration-150 group-hover/like:scale-110",
														liked ? "fill-primary text-primary" : "",
													)}
													aria-hidden="true"
												/>
												<span className="tabular-nums">{likeCount}</span>
											</button>

											{onDeleteReview &&
											(rev.userId === currentUserId || canDeleteAnyReview) ? (
												<button
													type="button"
													onClick={() => setPendingDeleteReview(rev)}
													aria-label={`Hapus ulasan ${rev.authorName}`}
													title="Hapus ulasan"
													className="group/delete inline-flex items-center justify-center bg-transparent p-0 text-muted-foreground transition-colors hover:text-red-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
												>
													<Trash2
														className="size-4 transition-[color,transform] duration-150 group-hover/delete:scale-110"
														aria-hidden="true"
													/>
												</button>
											) : null}
										</div>
									}
								/>
							);
						})}
					</ul>

					<PlaceInfiniteFooter
						visibleCount={visibleCount}
						totalItems={totalItems}
						isInitialLoading={isInitialLoading}
						isFetchingMore={isFetchingMore}
						error={error}
						sentinelRef={sentinelRef}
						onRetry={retry}
						loadingLabel="Memuat ulasan lainnya..."
					/>
				</>
			)}

			<Dialog
				open={Boolean(pendingDeleteReview)}
				onOpenChange={(open) => {
					if (!open) setPendingDeleteReview(null);
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Hapus ulasan ini?</DialogTitle>
						<DialogDescription>
							Ulasan yang dihapus akan dihilangkan dari halaman tempat dan
							rata-rata rating akan diperbarui otomatis.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setPendingDeleteReview(null)}
						>
							Batal
						</Button>
						<Button
							type="button"
							variant="destructive"
							onClick={() => {
								if (pendingDeleteReview && onDeleteReview) {
									onDeleteReview(pendingDeleteReview.id);
								}
								setPendingDeleteReview(null);
							}}
						>
							Hapus Ulasan
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
