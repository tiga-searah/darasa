import { BadgeCheck, GitPullRequest, Lock, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { AdminClaimsTab } from "~/components/admin/admin-claims-tab";
import { AdminPlacesTab } from "~/components/admin/admin-places-tab";
import { EditSuggestionsSection } from "~/components/contribute/edit-suggestions-section";
import { Button } from "~/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useDarasa } from "~/context/darasa-store";
import { getErrorMessage } from "~/lib/error-messages";
import type { Route } from "./+types/admin";

export function meta(_args: Route.MetaArgs) {
	return [
		{ title: "Admin | Darasa" },
		{
			name: "description",
			content:
				"Tinjau klaim profil usaha, verifikasi data tempat kuliner, dan moderasi usulan edit di Darasa.",
		},
	];
}

export default function AdminVerificationPage() {
	const {
		hydrated,
		currentUser,
		claims,
		places,
		bookmarkedPlaceIds,
		adminSummary,
		editSuggestions,
		reviewClaim,
		setPlaceVerification,
		reviewEditSuggestion,
		refreshAdminSummary,
		refreshAdminData,
		notify,
	} = useDarasa();

	const [searchParams, setSearchParams] = useSearchParams();
	const tabParam = searchParams.get("tab");
	const initialTab =
		tabParam === "places" || tabParam === "suggestions" ? tabParam : "claims";

	const [activeTab, setActiveTab] = useState<
		"claims" | "places" | "suggestions"
	>(initialTab);

	useEffect(() => {
		if (
			tabParam === "claims" ||
			tabParam === "places" ||
			tabParam === "suggestions"
		) {
			setActiveTab(tabParam);
		}
	}, [tabParam]);

	useEffect(() => {
		if (!hydrated || currentUser.role !== "admin") return;
		void refreshAdminData();
	}, [hydrated, currentUser.role, refreshAdminData]);

	if (tabParam === "users") {
		return <Navigate to="/admin/users" replace />;
	}

	if (!hydrated) {
		return (
			<section
				aria-busy="true"
				aria-label="Memuat halaman admin"
				className="space-y-6 pb-8"
			>
				<div className="space-y-2 border-b border-border pb-5">
					<div className="h-8 w-72 max-w-full rounded-[6px] bg-muted animate-pulse" />
					<div className="h-4 w-96 max-w-full rounded-[6px] bg-muted animate-pulse" />
				</div>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
					<div className="h-16 rounded-md bg-muted animate-pulse" />
					<div className="h-16 rounded-md bg-muted animate-pulse" />
					<div className="h-16 rounded-md bg-muted animate-pulse" />
				</div>
			</section>
		);
	}

	const handleTabChange = (nextTab: "claims" | "places" | "suggestions") => {
		setActiveTab(nextTab);
		setSearchParams(
			(prev) => {
				const next = new URLSearchParams(prev);
				if (nextTab === "claims") next.delete("tab");
				else next.set("tab", nextTab);
				return next;
			},
			{ replace: true },
		);
	};

	if (currentUser.role !== "admin") {
		return (
			<div className="space-y-6 pb-8">
				<header className="space-y-1 border-b border-border pb-5">
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						Halaman Khusus Administrator Kurasi
					</h1>
					<p className="max-w-2xl text-sm text-muted-foreground">
						Peninjauan klaim bisnis dan verifikasi tempat hanya dapat diakses
						oleh akun administrator.
					</p>
				</header>

				<section className="max-w-2xl space-y-5 pt-2">
					<div className="flex items-start gap-3.5">
						<span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-secondary-red/30 bg-red-soft text-red-text">
							<Lock className="size-5" aria-hidden="true" />
						</span>
						<div className="space-y-1">
							<h2 className="text-base font-semibold text-foreground">
								Akses Administrator Diperlukan
							</h2>
							<p className="text-sm text-muted-foreground">
								Masuk menggunakan akun administrator untuk mengelola antrean
								moderasi dan verifikasi tempat.
							</p>
						</div>
					</div>

					<Button asChild>
						<Link to="/login?redirect=/admin">Masuk sebagai Administrator</Link>
					</Button>
				</section>
			</div>
		);
	}

	const pendingClaims =
		adminSummary?.pendingClaims ??
		claims.filter((c) => c.status === "pending").length;
	const unverifiedPlaces =
		adminSummary?.unverifiedPlaces ??
		places.filter((p) => p.verificationStatus === "unverified").length;
	const pendingSuggestions =
		adminSummary?.pendingSuggestions ??
		editSuggestions.filter((s) => s.status === "pending").length;

	return (
		<div className="space-y-6 pb-8">
			<div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
				<div className="space-y-1.5">
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						Pusat Verifikasi &amp; Moderasi Darasa
					</h1>
					<p className="text-sm sm:text-base text-muted-foreground">
						Proses klaim kepemilikan usaha, tetapkan status verifikasi
						komunitas, dan tinjau usulan edit tempat.
					</p>
				</div>
			</div>

			<dl className="grid grid-cols-1 divide-y divide-border border-b border-border pb-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
				<div className="py-2 sm:py-1 sm:pr-6">
					<dt className="text-xs font-medium text-muted-foreground">
						Antrean Klaim Usaha
					</dt>
					<dd className="mt-1 text-2xl font-bold text-foreground tabular-nums">
						{pendingClaims} menunggu
					</dd>
				</div>

				<div className="py-2 sm:py-1 sm:px-6">
					<dt className="text-xs font-medium text-muted-foreground">
						Status Verifikasi Tempat
					</dt>
					<dd className="mt-1 text-2xl font-bold text-foreground tabular-nums">
						{unverifiedPlaces} belum terverifikasi
					</dd>
				</div>

				<div className="py-2 sm:py-1 sm:pl-6">
					<dt className="text-xs font-medium text-muted-foreground">
						Usulan Edit Tempat
					</dt>
					<dd className="mt-1 text-2xl font-bold text-foreground tabular-nums">
						{pendingSuggestions} menunggu
					</dd>
				</div>
			</dl>

			<Tabs
				value={activeTab}
				onValueChange={(val) =>
					handleTabChange(val as "claims" | "places" | "suggestions")
				}
			>
				<TabsList
					aria-label="Kategori peninjauan admin"
					className="w-full justify-start"
				>
					<TabsTrigger value="claims" className="flex-1 sm:flex-initial">
						<ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
						<span>Klaim Profil Usaha ({pendingClaims} menunggu)</span>
					</TabsTrigger>
					<TabsTrigger value="places" className="flex-1 sm:flex-initial">
						<BadgeCheck className="size-4 shrink-0" aria-hidden="true" />
						<span>
							Verifikasi &amp; Edit Tempat ({unverifiedPlaces} belum
							terverifikasi)
						</span>
					</TabsTrigger>
					<TabsTrigger value="suggestions" className="flex-1 sm:flex-initial">
						<GitPullRequest className="size-4 shrink-0" aria-hidden="true" />
						<span>Usulan Edit ({pendingSuggestions} menunggu)</span>
					</TabsTrigger>
				</TabsList>

				<TabsContent value="claims">
					<AdminClaimsTab
						claims={claims}
						onReviewClaim={async (claimId, decision, adminNote) => {
							try {
								await reviewClaim(claimId, decision, adminNote);
								void refreshAdminSummary();
							} catch (err) {
								notify(
									getErrorMessage(err, "Gagal memproses keputusan klaim."),
									"info",
								);
							}
						}}
					/>
				</TabsContent>

				<TabsContent value="places">
					<AdminPlacesTab
						places={places}
						bookmarkedCount={bookmarkedPlaceIds.length}
						onSetPlaceVerification={async (placeId, status) => {
							try {
								await setPlaceVerification(placeId, status);
								void refreshAdminSummary();
								return true;
							} catch (err) {
								notify(
									getErrorMessage(err, "Gagal memperbarui verifikasi tempat."),
									"info",
								);
								return false;
							}
						}}
					/>
				</TabsContent>

				<TabsContent value="suggestions">
					<div className="pt-4">
						{editSuggestions.length === 0 ? (
							<div className="border-t border-border py-14 text-center text-sm text-muted-foreground">
								Belum ada usulan edit tempat yang masuk dari kontributor.
							</div>
						) : (
							<EditSuggestionsSection
								title="Daftar Usulan Edit Kontributor"
								incoming={editSuggestions}
								onReview={reviewEditSuggestion}
							/>
						)}
					</div>
				</TabsContent>
			</Tabs>
		</div>
	);
}
