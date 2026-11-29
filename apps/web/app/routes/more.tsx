import type { MetaArgs } from "react-router";
import { MoreMenuGroups } from "~/components/shell/mobile-more-sheet";
import { useDarasa } from "~/context/darasa-store";

export function meta(_args: MetaArgs) {
	return [
		{ title: "Lainnya | Darasa" },
		{
			name: "description",
			content:
				"Menu navigasi tambahan, pengaturan tema tampilan (Light, Dark, System), dan informasi Darasa.",
		},
	];
}

export default function MorePage() {
	const { currentUser, bookmarkedPlaceIds, claims, adminSummary } = useDarasa();

	const adminAttentionCount =
		adminSummary?.pendingClaims ??
		claims.filter((c) => c.status === "pending").length;

	return (
		<div className="space-y-6 pb-8">
			<header className="space-y-1 border-b border-border pb-5">
				<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
					Lainnya
				</h1>
				<p className="max-w-2xl text-sm text-muted-foreground">
					Menu tambahan, pengaturan tampilan, dan informasi Darasa.
				</p>
			</header>

			<div className="max-w-2xl">
				<MoreMenuGroups
					currentUser={currentUser}
					bookmarkCount={bookmarkedPlaceIds.length}
					adminAttentionCount={adminAttentionCount}
				/>
			</div>
		</div>
	);
}
