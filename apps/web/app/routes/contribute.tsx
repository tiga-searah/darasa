import { useMemo } from "react";
import { Link, type MetaArgs } from "react-router";
import { useDarasa } from "~/context/darasa-store";
import { CONTRIBUTE_ACTIONS } from "~/data/contribute";
import { XP_REWARDS } from "~/data/contribute-xp";
import {
	ContributionHistorySection,
	type TimelineEntry,
} from "~/features/contributions/components/contribution-history-section";
import { ContributorHeroCard } from "~/features/contributions/components/contributor-hero-card";
import { EditSuggestionsSection } from "~/features/contributions/components/edit-suggestions-section";
import {
	type MissingInfoSuggestion,
	NeedContributionsSection,
} from "~/features/contributions/components/need-contributions-section";
import {
	formatRelativeContributionDate,
	getPlacePhotoCount,
} from "~/features/contributions/utils/contribution-helpers";
import {
	calculateContributorXp,
	getContributorLevel,
} from "~/lib/contributor-xp";

export function meta(_args: MetaArgs) {
	return [
		{ title: "Kontribusi | Darasa" },
		{
			name: "description",
			content:
				"Dasbor kontributor komunitas Darasa untuk menambah tempat, menulis ulasan, mengunggah foto, dan memperbarui info kuliner di Kabupaten Batang.",
		},
	];
}

export default function ContributeDashboardPage() {
	const {
		hydrated,
		currentUser,
		places,
		contributions,
		editSuggestions,
		reviewEditSuggestion,
	} = useDarasa();

	const isVisitor = currentUser.role === "visitor";

	const userContributions = useMemo(
		() =>
			isVisitor ? [] : contributions.filter((c) => c.userId === currentUser.id),
		[isVisitor, contributions, currentUser.id],
	);

	const contributionCounts = useMemo(
		() => ({
			places: userContributions.filter((c) => c.type === "place").length,
			reviews: userContributions.filter((c) => c.type === "review").length,
			photos: userContributions.filter((c) => c.type === "photo").length,
			edits: userContributions.filter((c) => c.type === "edit").length,
		}),
		[userContributions],
	);

	const totalXp = useMemo(
		() =>
			!isVisitor && typeof currentUser.xpTotal === "number"
				? currentUser.xpTotal
				: calculateContributorXp(contributionCounts),
		[isVisitor, currentUser.xpTotal, contributionCounts],
	);

	const levelInfo = useMemo(() => getContributorLevel(totalXp), [totalXp]);

	const unreviewedPlaces = useMemo(
		() =>
			places
				.filter((p) => !p.reviews.some((r) => r.userId === currentUser.id))
				.slice(0, 2),
		[places, currentUser.id],
	);

	const missingInfoPlaces = useMemo<MissingInfoSuggestion[]>(() => {
		const unreviewedIds = new Set(unreviewedPlaces.map((p) => p.id));
		return places
			.filter(
				(p) =>
					!unreviewedIds.has(p.id) && (!p.phone || getPlacePhotoCount(p) <= 1),
			)
			.slice(0, 2)
			.map((place) => {
				const photoCount = getPlacePhotoCount(place);
				const needsPhoto = photoCount <= 1;
				return {
					place,
					to: `/contribute/update-info?placeId=${place.id}`,
					reason: needsPhoto
						? `Baru memiliki ${photoCount} foto`
						: "Belum ada nomor kontak usaha",
					ctaLabel: needsPhoto ? "Tambah Foto" : "Lengkapi Info",
				};
			});
	}, [places, unreviewedPlaces]);

	const timelineEntries = useMemo<TimelineEntry[]>(() => {
		if (isVisitor) return [];

		return userContributions
			.map((item) => {
				const target = places.find((p) => p.id === item.placeId);
				const titleByType = {
					place: `Menambahkan ${item.placeName}`,
					review: `Mengulas ${item.placeName}`,
					photo: `Foto baru di ${item.placeName}`,
					edit: `Edit info ${item.placeName}`,
				} as const;

				return {
					id: item.id,
					kind: item.type,
					title: titleByType[item.type],
					subtitle: `${item.summary} · ${formatRelativeContributionDate(item.createdAt)}`,
					slug: target?.slug ?? "",
					createdAt: item.createdAt,
					xp: XP_REWARDS[item.type],
				};
			})
			.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
	}, [isVisitor, userContributions, places]);

	const mySuggestions = useMemo(() => {
		if (isVisitor) return { incoming: [], outgoing: [] };
		const incoming =
			currentUser.role === "admin"
				? editSuggestions.filter((item) => item.status === "pending")
				: [];
		const outgoing = editSuggestions.filter(
			(item) => item.proposerId === currentUser.id,
		);
		return { incoming, outgoing };
	}, [isVisitor, editSuggestions, currentUser.role, currentUser.id]);

	if (!hydrated) {
		return (
			<section
				aria-busy="true"
				aria-label="Memuat dasbor kontribusi"
				className="space-y-6 pb-8"
			>
				<div className="flex flex-col items-center pb-2 pt-1 space-y-3.5">
					<div className="size-14 rounded-full bg-muted" />
					<div className="h-7 w-36 rounded-[6px] bg-muted" />
					<div className="h-4 w-48 rounded-[6px] bg-muted" />
					<div className="h-12 w-full max-w-md rounded-md bg-muted" />
				</div>
				<div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
					{[1, 2, 3].map((item) => (
						<div key={item} className="h-19 bg-card p-4" />
					))}
				</div>
				<p role="status" className="text-xs text-muted-foreground">
					Memuat dasbor kontribusi...
				</p>
			</section>
		);
	}

	return (
		<div className="space-y-6 pb-8">
			<ContributorHeroCard
				currentUser={currentUser}
				isVisitor={isVisitor}
				levelInfo={levelInfo}
				counts={contributionCounts}
			/>

			<section
				aria-labelledby="contribute-actions-heading"
				className="space-y-3"
			>
				<h2
					id="contribute-actions-heading"
					className="text-base font-bold tracking-tight text-foreground"
				>
					Pilih Kontribusi
				</h2>

				<div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
					{CONTRIBUTE_ACTIONS.map((action) => {
						const Icon = action.icon;
						return (
							<Link
								key={action.id}
								to={action.to}
								className="group flex min-h-19 items-start gap-3 bg-card p-4 transition-colors hover:bg-primary-soft/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
							>
								<Icon
									className="mt-0.5 size-5 shrink-0 text-primary transition-transform group-hover:scale-105"
									aria-hidden="true"
								/>
								<div className="min-w-0 flex-1 space-y-0.5">
									<span className="block text-sm font-semibold text-foreground">
										{action.label}
									</span>
									<p className="text-xs text-muted-foreground leading-relaxed">
										{action.shortDesc}
									</p>
								</div>
							</Link>
						);
					})}
				</div>
			</section>

			<div className="grid grid-cols-1 gap-8 pt-2 lg:grid-cols-12 lg:gap-10">
				<NeedContributionsSection
					unreviewedPlaces={unreviewedPlaces}
					missingInfoPlaces={missingInfoPlaces}
				/>
				<ContributionHistorySection
					isVisitor={isVisitor}
					timelineEntries={timelineEntries}
				/>
			</div>

			{!isVisitor &&
			(mySuggestions.incoming.length > 0 ||
				mySuggestions.outgoing.length > 0) ? (
				<div className="border-t border-border pt-6">
					<EditSuggestionsSection
						incoming={mySuggestions.incoming}
						outgoing={mySuggestions.outgoing}
						onReview={reviewEditSuggestion}
					/>
				</div>
			) : null}
		</div>
	);
}
