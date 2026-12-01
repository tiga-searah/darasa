import gsap from "gsap";
import { ArrowRight, Eye, Star } from "lucide-react";
import {
	type FocusEvent,
	type KeyboardEvent,
	type PointerEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { Link } from "react-router";
import {
	BookmarkIconButton,
	PlaceScoreBadge,
} from "~/components/shared/place-card";
import { Button } from "~/components/ui/button";
import { Image } from "~/components/ui/image";
import type { PlaceWithMetrics } from "~/context/darasa-store";
import { cn, getScrollBehavior } from "~/lib/utils";
import { CarouselDots } from "./carousel-dots";

interface HorizontalPlaceShelfProps {
	headingId: string;
	title: string;
	items: PlaceWithMetrics[];
	mode: "hidden-gem" | "newest";
	viewAllTo?: string;
	onViewAll?: () => void;
	viewAllLabel: string;
	isBookmarked: (placeId: string) => boolean;
	onToggleBookmark: (placeId: string) => void;
}

export function HorizontalPlaceShelf({
	headingId,
	title,
	items,
	mode,
	viewAllTo,
	onViewAll,
	viewAllLabel,
	isBookmarked,
	onToggleBookmark,
}: HorizontalPlaceShelfProps) {
	const trackRef = useRef<HTMLDivElement>(null);
	const tweenRef = useRef<gsap.core.Tween | null>(null);
	const wheelSnapTimerRef = useRef<number | null>(null);
	const dragStateRef = useRef<{
		active: boolean;
		pointerId: number;
		startX: number;
		startScrollLeft: number;
		didDrag: boolean;
	} | null>(null);
	const suppressClickRef = useRef(false);

	const [pageCount, setPageCount] = useState(1);
	const [activePage, setActivePage] = useState(0);
	const [isDragging, setIsDragging] = useState(false);

	const clearActiveMotion = useCallback(() => {
		if (tweenRef.current) {
			tweenRef.current.kill();
			tweenRef.current = null;
		}
		if (wheelSnapTimerRef.current !== null) {
			window.clearTimeout(wheelSnapTimerRef.current);
			wheelSnapTimerRef.current = null;
		}
	}, []);

	const syncMetrics = useCallback(() => {
		const track = trackRef.current;
		if (!track) return;
		const { scrollLeft, scrollWidth, clientWidth } = track;
		const maxScroll = Math.max(0, scrollWidth - clientWidth);

		if (maxScroll <= 4 || clientWidth <= 0) {
			setPageCount(1);
			setActivePage(0);
			return;
		}

		const estimatedPages = Math.min(
			Math.max(2, Math.ceil(scrollWidth / Math.max(1, clientWidth * 0.85))),
			5,
		);
		const progress = Math.min(1, Math.max(0, scrollLeft / maxScroll));
		const nextActive = Math.round(progress * (estimatedPages - 1));
		setPageCount(estimatedPages);
		setActivePage(nextActive);
	}, []);

	const animateScrollTo = useCallback(
		(targetLeft: number) => {
			const track = trackRef.current;
			if (!track) return;
			const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
			const clamped = Math.max(0, Math.min(maxScroll, targetLeft));

			clearActiveMotion();

			if (getScrollBehavior() === "auto") {
				track.style.scrollSnapType = "";
				track.scrollLeft = clamped;
				syncMetrics();
				return;
			}

			track.style.scrollSnapType = "none";
			tweenRef.current = gsap.to(track, {
				scrollLeft: clamped,
				duration: 0.55,
				ease: "power3.out",
				onUpdate: syncMetrics,
				onComplete: () => {
					tweenRef.current = null;
					track.style.scrollSnapType = "";
					syncMetrics();
				},
			});
		},
		[clearActiveMotion, syncMetrics],
	);

	useEffect(() => {
		const itemTotal = items.length;
		if (itemTotal < 0) return;
		const track = trackRef.current;
		const frame = window.requestAnimationFrame(syncMetrics);
		window.addEventListener("resize", syncMetrics);

		let observer: ResizeObserver | undefined;
		if (track && typeof ResizeObserver !== "undefined") {
			observer = new ResizeObserver(() => syncMetrics());
			observer.observe(track);
		}

		return () => {
			window.cancelAnimationFrame(frame);
			window.removeEventListener("resize", syncMetrics);
			observer?.disconnect();
		};
	}, [items.length, syncMetrics]);

	useEffect(() => {
		return () => clearActiveMotion();
	}, [clearActiveMotion]);

	useEffect(() => {
		const track = trackRef.current;
		if (!track) return;

		const handleWheel = (event: WheelEvent) => {
			if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
			if (Math.abs(event.deltaY) < 1) return;

			const maxScroll = track.scrollWidth - track.clientWidth;
			if (maxScroll <= 4) return;

			const goingRight = event.deltaY > 0;
			const atStart = track.scrollLeft <= 2;
			const atEnd = track.scrollLeft >= maxScroll - 2;

			if ((goingRight && !atEnd) || (!goingRight && !atStart)) {
				event.preventDefault();
				if (tweenRef.current) {
					tweenRef.current.kill();
					tweenRef.current = null;
				}
				track.style.scrollSnapType = "none";
				track.scrollLeft += event.deltaY;
				syncMetrics();

				if (wheelSnapTimerRef.current !== null) {
					window.clearTimeout(wheelSnapTimerRef.current);
				}
				wheelSnapTimerRef.current = window.setTimeout(() => {
					wheelSnapTimerRef.current = null;
					track.style.scrollSnapType = "";
					syncMetrics();
				}, 180);
			}
		};

		track.addEventListener("wheel", handleWheel, { passive: false });
		return () => track.removeEventListener("wheel", handleWheel);
	}, [syncMetrics]);

	const scrollByStep = useCallback(
		(direction: -1 | 1) => {
			const track = trackRef.current;
			if (!track) return;
			const step = Math.max(260, Math.round(track.clientWidth * 0.78));
			animateScrollTo(track.scrollLeft + direction * step);
		},
		[animateScrollTo],
	);

	const scrollToPage = useCallback(
		(pageIndex: number) => {
			const track = trackRef.current;
			if (!track || pageCount <= 1) return;
			const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
			const targetLeft = (pageIndex / (pageCount - 1)) * maxScroll;
			animateScrollTo(targetLeft);
		},
		[animateScrollTo, pageCount],
	);

	const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (event.pointerType !== "mouse" || event.button !== 0) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest("button")) return;

		const track = trackRef.current;
		if (!track || track.scrollWidth <= track.clientWidth) return;

		clearActiveMotion();
		dragStateRef.current = {
			active: true,
			pointerId: event.pointerId,
			startX: event.clientX,
			startScrollLeft: track.scrollLeft,
			didDrag: false,
		};
	};

	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const drag = dragStateRef.current;
		const track = trackRef.current;
		if (!drag?.active || !track) return;

		const dx = event.clientX - drag.startX;
		if (!drag.didDrag && Math.abs(dx) > 6) {
			drag.didDrag = true;
			suppressClickRef.current = true;
			setIsDragging(true);
			track.style.scrollSnapType = "none";
			try {
				track.setPointerCapture(drag.pointerId);
			} catch {
				// Ignore if pointer capture is unavailable
			}
		}

		if (drag.didDrag) {
			track.scrollLeft = drag.startScrollLeft - dx;
			syncMetrics();
		}
	};

	const endPointerDrag = () => {
		const drag = dragStateRef.current;
		const track = trackRef.current;
		if (!drag || !track) return;

		if (drag.didDrag) {
			try {
				if (track.hasPointerCapture(drag.pointerId)) {
					track.releasePointerCapture(drag.pointerId);
				}
			} catch {
				// Ignore
			}
			track.style.scrollSnapType = "";
			setIsDragging(false);
			window.setTimeout(() => {
				suppressClickRef.current = false;
			}, 0);
		}
		dragStateRef.current = null;
	};

	const handleTrackKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		const track = trackRef.current;
		if (!track) return;
		if (event.key === "ArrowRight") {
			event.preventDefault();
			scrollByStep(1);
		} else if (event.key === "ArrowLeft") {
			event.preventDefault();
			scrollByStep(-1);
		} else if (event.key === "Home") {
			event.preventDefault();
			animateScrollTo(0);
		} else if (event.key === "End") {
			event.preventDefault();
			animateScrollTo(track.scrollWidth);
		}
	};

	const handleCardFocus = (event: FocusEvent<HTMLElement>) => {
		const track = trackRef.current;
		const card = event.currentTarget;
		if (!track) return;

		const cardLeft = card.offsetLeft;
		const cardRight = cardLeft + card.offsetWidth;
		const viewLeft = track.scrollLeft;
		const viewRight = viewLeft + track.clientWidth;

		if (cardLeft < viewLeft + 8) {
			animateScrollTo(Math.max(0, cardLeft - 12));
		} else if (cardRight > viewRight - 8) {
			animateScrollTo(cardRight - track.clientWidth + 12);
		}
	};

	return (
		<section
			aria-labelledby={headingId}
			aria-roledescription="carousel"
			onKeyDown={handleTrackKeyDown}
			className="space-y-3"
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2
					id={headingId}
					className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
				>
					{title}
				</h2>

				{viewAllTo ? (
					<Button
						asChild
						variant="ghost"
						size="icon"
						className="size-11 rounded-full"
					>
						<Link to={viewAllTo} aria-label={viewAllLabel} title={viewAllLabel}>
							<ArrowRight className="size-5" aria-hidden="true" />
						</Link>
					</Button>
				) : onViewAll ? (
					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={onViewAll}
						aria-label={viewAllLabel}
						title={viewAllLabel}
						className="size-11 rounded-full"
					>
						<ArrowRight className="size-5" aria-hidden="true" />
					</Button>
				) : null}
			</div>

			{items.length === 0 ? (
				<div className="rounded-lg border border-border bg-card p-6 text-center">
					<p className="text-sm font-medium text-foreground">
						Belum ada tempat kuliner pada bagian ini.
					</p>
				</div>
			) : (
				<>
					{/* biome-ignore lint/a11y/noStaticElementInteractions: Horizontal scroll track supports mouse pointer drag-to-scroll */}
					<div
						ref={trackRef}
						onScroll={syncMetrics}
						onPointerDown={handlePointerDown}
						onPointerMove={handlePointerMove}
						onPointerUp={endPointerDrag}
						onPointerCancel={endPointerDrag}
						onDragStart={(e) => e.preventDefault()}
						onClickCapture={(e) => {
							if (suppressClickRef.current) {
								e.preventDefault();
								e.stopPropagation();
								suppressClickRef.current = false;
							}
						}}
						className={cn(
							"darasa-shelf-scroll flex gap-4 overflow-x-auto pb-1 snap-x snap-mandatory rounded-lg",
							isDragging ? "cursor-grabbing select-none" : "cursor-grab",
						)}
					>
						{items.map((place) => {
							const saved = isBookmarked(place.id);
							return (
								<article
									key={`${mode}-${place.id}`}
									onFocus={handleCardFocus}
									className="group relative flex w-[256px] shrink-0 snap-start flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-input has-[h3_a:focus-visible]:border-ring has-[h3_a:focus-visible]:ring-2 has-[h3_a:focus-visible]:ring-ring has-[h3_a:focus-visible]:ring-offset-2 has-[h3_a:focus-visible]:ring-offset-card sm:w-68"
								>
									<div className="relative aspect-16/10 w-full overflow-hidden bg-muted">
										<Image
											src={place.photos[0] ?? "/images/megono-batang.svg"}
											alt={`Sajian ${place.name} di ${place.district}`}
											width={544}
											height={340}
											draggable={false}
											className="h-full w-full object-cover"
										/>
										{mode === "hidden-gem" ? (
											<div className="absolute right-2.5 top-2.5">
												<PlaceScoreBadge
													mode="hidden-gem"
													score={place.hiddenGemScore}
												/>
											</div>
										) : null}
									</div>

									<div className="flex flex-1 flex-col gap-2 p-3.5">
										<div className="flex items-start justify-between gap-2">
											<h3 className="min-w-0 flex-1 line-clamp-2 text-sm font-bold leading-snug text-foreground">
												<Link
													to={`/places/${place.slug}`}
													draggable={false}
													className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none"
												>
													{place.name}
												</Link>
											</h3>
											<BookmarkIconButton
												placeName={place.name}
												saved={saved}
												onToggle={() => onToggleBookmark(place.id)}
											/>
										</div>

										<p className="truncate text-xs text-muted-foreground">
											{place.district} · {place.category}
										</p>

										<div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-2 text-xs">
											<span className="inline-flex items-center gap-1 font-semibold text-foreground tabular-nums">
												<Star
													className="size-3.5 fill-accent-yellow text-accent-yellow"
													aria-hidden="true"
												/>
												{place.reviewCount > 0
													? place.averageRating.toFixed(1)
													: "Baru"}
												<span className="font-normal text-muted-foreground">
													({place.reviewCount})
												</span>
											</span>
											<span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
												<Eye
													className="size-3.5 text-primary"
													aria-hidden="true"
												/>
												{place.views.toLocaleString("id-ID")}
											</span>
										</div>
									</div>
								</article>
							);
						})}
					</div>

					<CarouselDots
						count={pageCount}
						activeIndex={activePage}
						labelPrefix={`Halaman ${title}`}
						onSelect={scrollToPage}
					/>
				</>
			)}
		</section>
	);
}
