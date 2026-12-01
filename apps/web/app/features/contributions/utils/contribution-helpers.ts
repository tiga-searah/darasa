import type { PlaceWithMetrics } from "~/context/darasa-store";

export function formatRelativeContributionDate(isoDate: string): string {
	const parsed = Date.parse(isoDate);
	if (Number.isNaN(parsed)) return "Baru saja";
	return new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
	}).format(new Date(parsed));
}

export function getPlacePhotoCount(place: PlaceWithMetrics): number {
	return (
		place.photos.filter((src) => !src.endsWith(".svg")).length ||
		place.photos.length
	);
}
