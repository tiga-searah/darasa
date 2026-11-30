import {
	AlertCircle,
	ArrowLeft,
	Award,
	BadgeCheck,
	Calendar,
	ExternalLink,
	GitPullRequest,
	Lock,
	MapPin,
	Pencil,
	RefreshCw,
	ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { AdminEditUserForm } from "~/components/admin/admin-edit-user-form";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { VerificationBadge } from "~/components/verification-badge";
import { useDarasa } from "~/context/darasa-store";
import { ROLE_LABELS } from "~/data/nav-config";
import {
	computeAdminUserStats,
	findAdminUserById,
	formatAdminUserDate,
	ROLE_BADGE_VARIANT,
} from "~/lib/admin-user-stats";
import { type ApiAdminUserItem, api } from "~/lib/api-client";
import { getErrorMessage } from "~/lib/error-messages";
import type { ClaimStatus, EditSuggestionStatus } from "~/lib/types";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/admin-user-detail";

export function meta(_args: Route.MetaArgs) {
	return [
		{ title: "Admin | Darasa" },
		{
			name: "description",
			content:
				"Perbarui data akun pengguna serta lihat statistik XP dan aktivitas moderasi di Darasa.",
		},
	];
}

const MODERATION_STATUS_BADGE: Record<
	ClaimStatus | EditSuggestionStatus,
	{ variant: "default" | "destructive" | "yellow"; label: string }
> = {
	approved: { variant: "default", label: "Disetujui" },
	rejected: { variant: "destructive", label: "Ditolak" },
	pending: { variant: "yellow", label: "Menunggu Tinjauan" },
};

function readRouteUserState(
	state: unknown,
	userId: string,
): ApiAdminUserItem | null {
	if (!state || typeof state !== "object" || !("user" in state)) return null;
	const candidate = (state as { user?: unknown }).user;
	if (
		candidate &&
		typeof candidate === "object" &&
		"id" in candidate &&
		(candidate as { id?: unknown }).id === userId
	) {
		return candidate as ApiAdminUserItem;
	}
	return null;
}

export default function AdminUserDetailPage() {
	const { userId = "" } = useParams();
	const location = useLocation();
	const {
		hydrated,
		currentUser,
		places,
		claims,
		editSuggestions,
		adminUpdateUser,
	} = useDarasa();

	const initialStateUser = useMemo(
		() => readRouteUserState(location.state, userId),
		[location.state, userId],
	);

	const [user, setUser] = useState<ApiAdminUserItem | null>(initialStateUser);
	const [isLoadingUser, setIsLoadingUser] = useState(!initialStateUser);
	const [fetchError, setFetchError] = useState<string | null>(null);

	const loadUser = useCallback(
		async (signal?: AbortSignal) => {
			setIsLoadingUser(true);
			setFetchError(null);
			try {
				const found = await findAdminUserById(
					userId,
					(page, limit, abortSignal) =>
						api.admin.users({ page, limit }, { signal: abortSignal }),
					signal,
				);
				if (signal?.aborted) return;
				setUser(found);
			} catch (err) {
				if (signal?.aborted) return;
				setFetchError(
					getErrorMessage(err, "Gagal memuat data pengguna dari server."),
				);
			} finally {
				if (!signal?.aborted) {
					setIsLoadingUser(false);
				}
			}
		},
		[userId],
	);

	useEffect(() => {
		if (!hydrated || currentUser.role !== "admin") return;

		if (initialStateUser) {
			setUser(initialStateUser);
			setIsLoadingUser(false);
			setFetchError(null);
			return;
		}

		const controller = new AbortController();
		void loadUser(controller.signal);
		return () => controller.abort();
	}, [hydrated, currentUser.role, initialStateUser, loadUser]);

	const stats = useMemo(
		() =>
			user
				? computeAdminUserStats(user, { places, claims, editSuggestions })
				: null,
		[user, places, claims, editSuggestions],
	);

	if (!hydrated) {
		return (
			<section
				aria-busy="true"
				aria-label="Memuat detail pengguna"
				className="space-y-6 pb-10"
			>
				<div className="space-y-2 border-b border-border pb-6">
					<div className="h-5 w-44 rounded-[6px] bg-muted animate-pulse" />
					<div className="h-9 w-72 max-w-full rounded-[6px] bg-muted animate-pulse" />
				</div>
				<div className="h-52 rounded-[10px] bg-muted animate-pulse" />
				<div className="h-36 rounded-[10px] bg-muted animate-pulse" />
			</section>
		);
	}

	if (currentUser.role !== "admin") {
		return (
			<div className="space-y-6 pb-10">
				<header className="space-y-1 border-b border-border pb-5">
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						Halaman Khusus Administrator Kurasi
					</h1>
					<p className="max-w-2xl text-sm text-muted-foreground">
						Data akun, penyuntingan, dan statistik pengguna hanya dapat diakses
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
								Masuk menggunakan akun administrator untuk membuka halaman
								pengguna ini.
							</p>
						</div>
					</div>
					<Button asChild>
						<Link
							to={`/login?redirect=${encodeURIComponent(`/admin/users/${userId}`)}`}
						>
							Masuk sebagai Administrator
						</Link>
					</Button>
				</section>
			</div>
		);
	}

	if (isLoadingUser && !user) {
		return (
			<section
				aria-busy="true"
				aria-label="Memuat statistik pengguna"
				className="space-y-6 pb-10"
			>
				<div className="space-y-2 border-b border-border pb-6">
					<Link
						to="/admin/users"
						className="inline-flex min-h-11 items-center gap-2.5 rounded-[6px] text-base font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
						<span>Kembali</span>
					</Link>
					<div className="h-9 w-72 max-w-full rounded-[6px] bg-muted animate-pulse" />
				</div>
				<div className="h-52 rounded-[10px] bg-muted animate-pulse" />
				<div className="h-36 rounded-[10px] bg-muted animate-pulse" />
			</section>
		);
	}

	if (fetchError && !user) {
		return (
			<div className="space-y-6 pb-10">
				<header className="space-y-2 border-b border-border pb-6">
					<Link
						to="/admin/users"
						className="inline-flex min-h-11 items-center gap-2.5 rounded-[6px] text-base font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
						<span>Kembali</span>
					</Link>
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						Gagal Memuat Pengguna
					</h1>
				</header>

				<div
					role="alert"
					className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-secondary-red/40 bg-red-soft px-4 py-3 text-sm text-red-text"
				>
					<div className="flex items-center gap-2">
						<AlertCircle className="size-4 shrink-0" aria-hidden="true" />
						<span>{fetchError}</span>
					</div>
					<Button
						type="button"
						variant="outline"
						onClick={() => void loadUser()}
					>
						Coba Lagi
					</Button>
				</div>
			</div>
		);
	}

	if (!user || !stats) {
		return (
			<div className="space-y-6 pb-10">
				<header className="space-y-2 border-b border-border pb-6">
					<Link
						to="/admin/users"
						className="inline-flex min-h-11 items-center gap-2.5 rounded-[6px] text-base font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
						<span>Kembali</span>
					</Link>
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						Pengguna Tidak Ditemukan
					</h1>
				</header>

				<p className="max-w-xl text-sm text-muted-foreground">
					Akun pengguna dengan ID tersebut tidak ditemukan di sistem.
				</p>
				<Button asChild size="lg" className="text-base">
					<Link to="/admin/users">
						<ArrowLeft className="size-5" aria-hidden="true" />
						Kembali
					</Link>
				</Button>
			</div>
		);
	}

	const { levelInfo, submittedPlaces, suggestions, claims: userClaims } = stats;

	return (
		<div className="space-y-8 pb-10">
			<header className="space-y-2 border-b border-border pb-6">
				<div>
					<Link
						to="/admin/users"
						className="inline-flex min-h-11 items-center gap-2.5 rounded-[6px] text-base font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
						<span>Kembali</span>
					</Link>
				</div>

				<div className="flex flex-wrap items-center justify-between gap-4">
					<div className="flex flex-wrap items-center gap-2.5 min-w-0">
						<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
							{user.name}
							{user.id === currentUser.id ? (
								<span className="ml-2 text-base font-normal text-muted-foreground">
									(Anda)
								</span>
							) : null}
						</h1>
						<Badge variant={ROLE_BADGE_VARIANT[user.role]}>
							{ROLE_LABELS[user.role] ?? user.role}
						</Badge>
					</div>

					<Button
						type="button"
						variant="outline"
						onClick={() => void loadUser()}
						disabled={isLoadingUser}
					>
						<RefreshCw
							className={`size-4 ${isLoadingUser ? "animate-spin" : ""}`}
							aria-hidden="true"
						/>
						Muat Ulang
					</Button>
				</div>
			</header>

			<div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
				<aside
					aria-labelledby="user-account-heading"
					className="lg:col-span-5 lg:col-start-8 lg:row-start-1 rounded-lg border border-border bg-card p-5 space-y-5 self-start"
				>
					<div className="space-y-4">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<h2
								id="user-account-heading"
								className="text-base font-bold text-foreground"
							>
								Ringkasan Akun &amp; XP
							</h2>
							<Badge variant="default">
								<Award className="size-3.5" aria-hidden="true" />
								Level {levelInfo.level} · {levelInfo.title}
							</Badge>
						</div>

						<div className="space-y-2">
							<div className="flex items-baseline justify-between gap-2">
								<p className="text-2xl font-bold text-foreground tabular-nums">
									{user.xpTotal.toLocaleString("id-ID")} XP
								</p>
								<span className="text-xs font-semibold text-primary-hover tabular-nums">
									{levelInfo.progressPercent}%
								</span>
							</div>
							<div
								role="progressbar"
								aria-valuenow={levelInfo.progressPercent}
								aria-valuemin={0}
								aria-valuemax={100}
								aria-label={`Progres level ${user.name}`}
								className="h-2 w-full overflow-hidden rounded-full bg-muted"
							>
								<div
									className="h-full rounded-full bg-primary transition-[width] duration-300"
									style={{ width: `${levelInfo.progressPercent}%` }}
								/>
							</div>
							<p className="text-xs text-muted-foreground">
								{levelInfo.nextLevelTitle !== null
									? `${levelInfo.xpToNext.toLocaleString("id-ID")} XP menuju Level ${levelInfo.level + 1} (${levelInfo.nextLevelTitle})`
									: "Tingkat tertinggi kontributor Darasa"}
							</p>
						</div>
					</div>

					<dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border pt-4 text-sm">
						<div className="space-y-0.5">
							<dt className="text-xs font-medium text-muted-foreground">
								Metode Masuk
							</dt>
							<dd className="font-medium text-foreground">
								{user.hasPassword ? "Kata sandi aktif" : "OAuth Google"}
							</dd>
						</div>
						<div className="space-y-0.5">
							<dt className="text-xs font-medium text-muted-foreground">
								Bergabung
							</dt>
							<dd className="flex items-center gap-1.5 font-medium text-foreground">
								<Calendar
									className="size-3.5 text-muted-foreground shrink-0"
									aria-hidden="true"
								/>
								<span>{formatAdminUserDate(user.createdAt)}</span>
							</dd>
						</div>
						<div className="space-y-0.5">
							<dt className="text-xs font-medium text-muted-foreground">
								Terakhir Diperbarui
							</dt>
							<dd className="font-medium text-foreground">
								{formatAdminUserDate(user.updatedAt, true)}
							</dd>
						</div>
						<div className="space-y-0.5">
							<dt className="text-xs font-medium text-muted-foreground">
								ID Pengguna
							</dt>
							<dd className="font-mono text-xs text-muted-foreground break-all">
								{user.id}
							</dd>
						</div>
					</dl>
				</aside>

				<div className="lg:col-span-7 lg:col-start-1 lg:row-start-1">
					<AdminEditUserForm
						user={user}
						onSave={adminUpdateUser}
						onUpdated={(updated) => setUser(updated)}
					/>
				</div>
			</div>

			<section aria-labelledby="user-stats-heading" className="space-y-3">
				<h2
					id="user-stats-heading"
					className="text-lg font-bold tracking-tight text-foreground"
				>
					Statistik Kontribusi
				</h2>

				<dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
					<div className="rounded-lg border border-border bg-card p-4">
						<dt className="text-xs font-medium text-muted-foreground">
							Tempat Diajukan
						</dt>
						<dd className="mt-1 text-2xl font-bold text-foreground tabular-nums">
							{submittedPlaces.length}
						</dd>
					</div>

					<div className="rounded-lg border border-border bg-card p-4">
						<dt className="text-xs font-medium text-muted-foreground">
							Usulan Edit
						</dt>
						<dd className="mt-1 text-2xl font-bold text-foreground tabular-nums">
							{suggestions.total}
						</dd>
						<p className="mt-0.5 text-xs text-muted-foreground">
							{suggestions.approved} disetujui · {suggestions.pending} menunggu
						</p>
					</div>

					<div className="rounded-lg border border-border bg-card p-4">
						<dt className="text-xs font-medium text-muted-foreground">
							Klaim Usaha
						</dt>
						<dd className="mt-1 text-2xl font-bold text-foreground tabular-nums">
							{userClaims.total}
						</dd>
						<p className="mt-0.5 text-xs text-muted-foreground">
							{userClaims.approved} disetujui · {userClaims.pending} menunggu
						</p>
					</div>

					<div className="rounded-lg border border-border bg-card p-4">
						<dt className="text-xs font-medium text-muted-foreground">
							Ditolak
						</dt>
						<dd className="mt-1 text-2xl font-bold text-foreground tabular-nums">
							{suggestions.rejected + userClaims.rejected}
						</dd>
						<p className="mt-0.5 text-xs text-muted-foreground">
							{suggestions.rejected} usulan · {userClaims.rejected} klaim
						</p>
					</div>
				</dl>
			</section>

			<section aria-labelledby="user-places-heading" className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h2
						id="user-places-heading"
						className="flex items-center gap-2 text-lg font-bold text-foreground"
					>
						<BadgeCheck className="size-4 text-primary" aria-hidden="true" />
						Tempat yang Diajukan
					</h2>
					<span className="text-xs font-semibold text-muted-foreground tabular-nums">
						{submittedPlaces.length} tempat
					</span>
				</div>

				{submittedPlaces.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Belum ada tempat kuliner yang diajukan oleh pengguna ini.
					</p>
				) : (
					<div
						className={cn(
							"rounded-lg border border-border bg-card",
							submittedPlaces.length > 4 && "max-h-76 overflow-y-auto",
						)}
					>
						<ul className="divide-y divide-border px-5">
							{submittedPlaces.map((place) => (
								<li
									key={place.id}
									className="flex flex-wrap items-center justify-between gap-3 py-3.5"
								>
									<div className="min-w-0 space-y-1">
										<p className="truncate text-sm font-semibold text-foreground">
											{place.name}
										</p>
										<div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
											<span className="inline-flex items-center gap-1">
												<MapPin className="size-3" aria-hidden="true" />
												{place.district}
											</span>
											<span>·</span>
											<span>{place.category}</span>
										</div>
									</div>
									<div className="flex flex-wrap items-center gap-2">
										<VerificationBadge status={place.verificationStatus} />
										<Button asChild variant="outline" size="sm">
											<Link to={`/admin/places/${place.slug}/edit`}>
												<Pencil className="size-3.5" aria-hidden="true" />
												Edit
											</Link>
										</Button>
										<Button asChild variant="ghost" size="sm">
											<Link to={`/places/${place.slug}`}>
												<ExternalLink className="size-3.5" aria-hidden="true" />
												Lihat
											</Link>
										</Button>
									</div>
								</li>
							))}
						</ul>
					</div>
				)}
			</section>

			<section aria-labelledby="user-suggestions-heading" className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h2
						id="user-suggestions-heading"
						className="flex items-center gap-2 text-lg font-bold text-foreground"
					>
						<GitPullRequest
							className="size-4 text-primary"
							aria-hidden="true"
						/>
						Riwayat Usulan Edit Info
					</h2>
					<span className="text-xs font-semibold text-muted-foreground tabular-nums">
						{suggestions.total} usulan
					</span>
				</div>

				{suggestions.items.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Belum ada usulan pembaruan info tempat dari pengguna ini.
					</p>
				) : (
					<div
						className={cn(
							"rounded-lg border border-border bg-card",
							suggestions.items.length > 4 && "max-h-76 overflow-y-auto",
						)}
					>
						<ul className="divide-y divide-border px-5">
							{suggestions.items.map((item) => {
								const badge = MODERATION_STATUS_BADGE[item.status];
								return (
									<li
										key={item.id}
										className="flex flex-wrap items-start justify-between gap-3 py-3.5"
									>
										<div className="min-w-0 space-y-1">
											{item.placeSlug ? (
												<Link
													to={`/places/${item.placeSlug}`}
													className="text-sm font-semibold text-foreground hover:text-primary hover:underline"
												>
													{item.placeName || "Tempat Kuliner"}
												</Link>
											) : (
												<span className="text-sm font-semibold text-foreground">
													{item.placeName || "Tempat Kuliner"}
												</span>
											)}
											{item.note ? (
												<p className="text-xs text-muted-foreground">
													{item.note}
												</p>
											) : null}
											<p className="text-xs text-muted-foreground">
												Diajukan {formatAdminUserDate(item.createdAt)}
											</p>
										</div>
										<Badge variant={badge.variant}>{badge.label}</Badge>
									</li>
								);
							})}
						</ul>
					</div>
				)}
			</section>

			<section aria-labelledby="user-claims-heading" className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h2
						id="user-claims-heading"
						className="flex items-center gap-2 text-lg font-bold text-foreground"
					>
						<ShieldCheck className="size-4 text-primary" aria-hidden="true" />
						Riwayat Klaim Kepemilikan Usaha
					</h2>
					<span className="text-xs font-semibold text-muted-foreground tabular-nums">
						{userClaims.total} klaim
					</span>
				</div>

				{userClaims.items.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Pengguna ini belum pernah mengajukan klaim kepemilikan usaha.
					</p>
				) : (
					<div
						className={cn(
							"rounded-lg border border-border bg-card",
							userClaims.items.length > 4 && "max-h-85 overflow-y-auto",
						)}
					>
						<ul className="divide-y divide-border px-5">
							{userClaims.items.map((claim) => {
								const badge = MODERATION_STATUS_BADGE[claim.status];
								return (
									<li
										key={claim.id}
										className="flex flex-wrap items-start justify-between gap-3 py-3.5"
									>
										<div className="min-w-0 space-y-1">
											<p className="text-sm font-semibold text-foreground">
												{claim.placeName}
											</p>
											<p className="text-xs text-muted-foreground">
												Peran usaha: {claim.businessRole} · WhatsApp:{" "}
												{claim.whatsappNumber}
											</p>
											{claim.evidenceSummary ? (
												<p className="text-xs text-muted-foreground">
													{claim.evidenceSummary}
												</p>
											) : null}
											<p className="text-xs text-muted-foreground">
												Diajukan {formatAdminUserDate(claim.submittedAt)}
											</p>
										</div>
										<Badge variant={badge.variant}>{badge.label}</Badge>
									</li>
								);
							})}
						</ul>
					</div>
				)}
			</section>
		</div>
	);
}
