import { useCallback, useMemo } from "react";
import { useNavigate } from "react-router";
import { useDarasa } from "~/context/darasa-store";
import { CategoryDistrictDirectory } from "~/features/home/components/category-district-directory";
import {
	HomeEmptyState,
	HomeSkeleton,
} from "~/features/home/components/home-states";
import { HorizontalPlaceShelf } from "~/features/home/components/horizontal-place-shelf";
import {
	LatestUpdatesSection,
	type UpdateFeedEntry,
} from "~/features/home/components/latest-updates-section";
import { PopularSpotlight } from "~/features/home/components/popular-spotlight";
import type { Route } from "./+types/home";

export function meta(_args: Route.MetaArgs) {
	return [
		{ title: "Home | Darasa" },
		{
			name: "description",
			content:
				"Beranda Darasa: kuliner populer Batang, pembaruan ulasan terbaru, hidden gem, tempat baru ditambahkan, serta direktori kategori dan kawasan.",
		},
	];
}

export default function HomePage() {
	const {
		places,
		hydrated,
		isBookmarked,
		toggleBookmark,
		setExploreFilters,
		resetExploreFilters,
		refreshData,
	} = useDarasa();
	const navigate = useNavigate();

	const publishedPlaces = useMemo(
		() => places.filter((p) => p.status !== "archived"),
		[places],
	);

	const popularSpotlightPlaces = useMemo(
		() =>
			[...publishedPlaces]
				.sort(
					(a, b) =>
						b.reviewCount - a.reviewCount ||
						b.averageRating - a.averageRating ||
						b.exploreScore - a.exploreScore,
				)
				.slice(0, 5),
		[publishedPlaces],
	);

	const newestPlaces = useMemo(
		() =>
			[...publishedPlaces].sort(
				(a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
			),
		[publishedPlaces],
	);

	const hiddenGemPlaces = useMemo(
		() =>
			[...publishedPlaces]
				.filter((p) => p.hiddenGemEligible)
				.sort((a, b) => b.hiddenGemScore - a.hiddenGemScore),
		[publishedPlaces],
	);

	const updateEntries = useMemo<UpdateFeedEntry[]>(() => {
		const entries: UpdateFeedEntry[] = [];

		for (const place of publishedPlaces) {
			const latestReview = place.reviews[0];
			if (latestReview) {
				entries.push({
					id: `rev-${latestReview.id}`,
					kind: "review",
					place,
					title: place.name,
					snippet: latestReview.comment,
					actorName: latestReview.authorName,
					rating: latestReview.rating,
					timestamp: latestReview.createdAt,
				});
			} else {
				entries.push({
					id: `plc-${place.id}`,
					kind: "place",
					place,
					title: place.name,
					snippet: place.description,
					actorName: place.submittedByName,
					timestamp: place.createdAt,
				});
			}
		}

		entries.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
		return entries.slice(0, 9);
	}, [publishedPlaces]);

	const openExploreWith = useCallback(
		(preset: Parameters<typeof setExploreFilters>[0]) => {
			resetExploreFilters();
			setExploreFilters(preset);
			navigate("/explore");
		},
		[navigate, resetExploreFilters, setExploreFilters],
	);

	if (!hydrated) {
		return <HomeSkeleton />;
	}

	if (publishedPlaces.length === 0) {
		return <HomeEmptyState onRefresh={refreshData} />;
	}

	return (
		<div className="space-y-10 pb-8">
			<PopularSpotlight
				places={popularSpotlightPlaces}
				hydrated={hydrated}
				isBookmarked={isBookmarked}
				onToggleBookmark={toggleBookmark}
			/>

			<LatestUpdatesSection
				entries={updateEntries}
				onViewAll={() => openExploreWith({ sortBy: "newest" })}
			/>

			<HorizontalPlaceShelf
				headingId="home-hidden-gem-heading"
				title="Hidden Gem Batang"
				items={hiddenGemPlaces}
				mode="hidden-gem"
				viewAllTo="/hidden-gem"
				viewAllLabel="Semua Hidden Gems"
				isBookmarked={isBookmarked}
				onToggleBookmark={toggleBookmark}
			/>

			<HorizontalPlaceShelf
				headingId="home-newest-heading"
				title="Baru Ditambahkan"
				items={newestPlaces}
				mode="newest"
				onViewAll={() => openExploreWith({ sortBy: "newest" })}
				viewAllLabel="Semua Tempat Terbaru"
				isBookmarked={isBookmarked}
				onToggleBookmark={toggleBookmark}
			/>

			<CategoryDistrictDirectory
				places={publishedPlaces}
				onSelectFilter={openExploreWith}
			/>
		</div>
	);
}
