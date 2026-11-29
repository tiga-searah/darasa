import { AlertCircle, Eye, RefreshCw, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { ActiveFilterChip } from "~/components/active-filter-chip";
import { ClearableSearchInput } from "~/components/clearable-search-input";
import { PlaceInfiniteFooter } from "~/components/place-infinite-footer";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "~/components/ui/table";
import { ROLE_LABELS } from "~/data/nav-config";
import {
	formatAdminUserDate,
	ROLE_BADGE_VARIANT,
} from "~/lib/admin-user-stats";
import { type ApiAdminUserItem, api } from "~/lib/api-client";
import { useIncrementalReveal, useInfiniteList } from "~/lib/use-infinite-list";
import { cn } from "~/lib/utils";

type RoleFilter = "all" | "user" | "owner" | "admin";

const ROLE_OPTIONS: Array<{ value: RoleFilter; label: string }> = [
	{ value: "all", label: "Semua" },
	{ value: "user", label: ROLE_LABELS.user },
	{ value: "owner", label: ROLE_LABELS.owner },
	{ value: "admin", label: ROLE_LABELS.admin },
];

interface AdminUsersTabProps {
	currentAdminId: string;
}

function UserIdentity({
	user,
	isSelf,
}: {
	user: ApiAdminUserItem;
	isSelf: boolean;
}) {
	return (
		<div className="flex min-w-0 items-center gap-3">
			<img
				src={user.avatarUrl || "/images/avatar-profile.svg"}
				alt={`Avatar ${user.name}`}
				width={36}
				height={36}
				onError={(e) => {
					e.currentTarget.src = "/images/avatar-profile.svg";
				}}
				className="size-9 shrink-0 rounded-full border border-border bg-muted object-cover"
			/>
			<div className="min-w-0">
				<p className="truncate font-semibold text-foreground">
					<Link
						to={`/admin/users/${user.id}`}
						state={{ user }}
						className="hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
					>
						{user.name}
					</Link>
					{isSelf ? (
						<span className="ml-1.5 text-xs font-normal text-muted-foreground">
							(Anda)
						</span>
					) : null}
				</p>
				<p className="truncate text-xs text-muted-foreground">{user.email}</p>
			</div>
		</div>
	);
}

export function AdminUsersTab({ currentAdminId }: AdminUsersTabProps) {
	const [keyword, setKeyword] = useState("");
	const [debouncedQuery, setDebouncedQuery] = useState("");
	const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
	const [reloadNonce, setReloadNonce] = useState(0);
	const tableWrapRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedQuery(keyword.trim());
		}, 250);
		return () => clearTimeout(timer);
	}, [keyword]);

	const emptyUsers = useMemo<ApiAdminUserItem[]>(() => [], []);

	const fetchUsersPage = useCallback(
		async ({
			page,
			limit,
			signal,
		}: {
			page: number;
			limit: number;
			signal: AbortSignal;
		}) => {
			const res = await api.admin.users(
				{
					role: roleFilter,
					q: debouncedQuery || undefined,
					page,
					limit,
				},
				{ signal },
			);
			return {
				data: res.data,
				meta: {
					...res.meta,
					totalPages: res.meta.total === 0 ? 0 : res.meta.totalPages,
				},
			};
		},
		[debouncedQuery, roleFilter],
	);

	const filterSignature = `${debouncedQuery}|${roleFilter}|${reloadNonce}`;
	const {
		visibleItems: users,
		visibleCount,
		totalItems,
		isInitialLoading,
		isFetchingMore,
		error,
		sentinelRef,
		retry,
	} = useInfiniteList(emptyUsers, {
		filterKey: filterSignature,
		batchSize: 12,
		fetchPage: fetchUsersPage,
	});

	useIncrementalReveal(tableWrapRef, users.length, filterSignature);

	const hasActiveFilters = Boolean(debouncedQuery) || roleFilter !== "all";

	const handleReset = () => {
		setKeyword("");
		setDebouncedQuery("");
		setRoleFilter("all");
	};

	const handleRefresh = () => {
		setReloadNonce((n) => n + 1);
	};

	return (
		<section className="space-y-5 pt-2" aria-label="Kelola pengguna Darasa">
			<div className="flex flex-col gap-3 border-b border-border pb-4">
				<div className="flex flex-wrap items-center gap-3">
					<ClearableSearchInput
						value={keyword}
						onChange={setKeyword}
						label="Cari nama atau email pengguna"
						placeholder="Cari nama atau email pengguna..."
						clearLabel="Hapus pencarian pengguna"
					/>
					<Button
						type="button"
						variant="outline"
						onClick={handleRefresh}
						disabled={isInitialLoading}
					>
						<RefreshCw
							className={`size-4 ${isInitialLoading ? "animate-spin" : ""}`}
							aria-hidden="true"
						/>
						Muat Ulang
					</Button>
				</div>

				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex flex-wrap items-center gap-2">
						{ROLE_OPTIONS.map((opt) => {
							const active = roleFilter === opt.value;
							return (
								<button
									key={opt.value}
									type="button"
									aria-pressed={active}
									onClick={() => setRoleFilter(opt.value)}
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
								{totalItems}
							</strong>{" "}
							pengguna ditemukan
						</span>

						{debouncedQuery ? (
							<ActiveFilterChip
								label={`"${debouncedQuery}"`}
								ariaLabel={`Hapus filter pencarian ${debouncedQuery}`}
								onClear={() => {
									setKeyword("");
									setDebouncedQuery("");
								}}
							/>
						) : null}

						{roleFilter !== "all" ? (
							<ActiveFilterChip
								label={ROLE_LABELS[roleFilter] ?? roleFilter}
								ariaLabel={`Hapus filter peran ${ROLE_LABELS[roleFilter] ?? roleFilter}`}
								onClear={() => setRoleFilter("all")}
							/>
						) : null}

						{hasActiveFilters ? (
							<Button variant="ghost" size="sm" onClick={handleReset}>
								<RotateCcw className="size-3.5" aria-hidden="true" />
								Reset
							</Button>
						) : null}
					</div>
				</div>
			</div>

			{error && users.length === 0 ? (
				<div
					role="alert"
					className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-secondary-red/40 bg-red-soft px-4 py-3 text-sm text-red-text"
				>
					<div className="flex items-center gap-2">
						<AlertCircle className="size-4 shrink-0" aria-hidden="true" />
						<span>{error}</span>
					</div>
					<Button type="button" variant="outline" onClick={retry}>
						Coba Lagi
					</Button>
				</div>
			) : null}

			{isInitialLoading && users.length === 0 ? (
				<div
					role="status"
					aria-busy="true"
					aria-label="Memuat daftar pengguna"
					className="space-y-2.5 border-t border-border pt-4"
				>
					<div className="h-12 rounded-md bg-muted animate-pulse" />
					<div className="h-12 rounded-md bg-muted animate-pulse" />
					<div className="h-12 rounded-md bg-muted animate-pulse" />
				</div>
			) : users.length === 0 ? (
				<div className="border-t border-border py-14 text-center space-y-4">
					<h2 className="text-lg font-semibold text-foreground">
						{hasActiveFilters
							? "Tidak ada pengguna yang cocok dengan filter"
							: "Belum ada pengguna terdaftar"}
					</h2>
					{hasActiveFilters ? (
						<Button variant="secondary" onClick={handleReset}>
							Tampilkan Semua Pengguna
						</Button>
					) : null}
				</div>
			) : (
				<>
					<div ref={tableWrapRef} className="border-t border-border">
						<ul className="divide-y divide-border md:hidden">
							{users.map((user) => (
								<li key={user.id} className="space-y-3 py-4">
									<div className="flex items-start justify-between gap-3">
										<UserIdentity
											user={user}
											isSelf={user.id === currentAdminId}
										/>
										<Badge variant={ROLE_BADGE_VARIANT[user.role]}>
											{ROLE_LABELS[user.role] ?? user.role}
										</Badge>
									</div>

									<div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
										<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
											<span className="font-semibold text-foreground tabular-nums">
												{user.xpTotal.toLocaleString("id-ID")} XP
											</span>
											<span>·</span>
											<span>
												{user.hasPassword ? "Kata sandi aktif" : "OAuth Google"}
											</span>
											<span>·</span>
											<span>{formatAdminUserDate(user.createdAt)}</span>
										</div>
										<Button asChild variant="outline" size="sm">
											<Link to={`/admin/users/${user.id}`} state={{ user }}>
												<Eye className="size-3.5" aria-hidden="true" />
												Lihat
											</Link>
										</Button>
									</div>
								</li>
							))}
						</ul>

						<div className="hidden md:block">
							<Table>
								<TableCaption className="sr-only">
									Daftar akun pengguna Darasa beserta peran, XP, dan status
									sandi
								</TableCaption>
								<TableHeader>
									<TableRow>
										<TableHead>Pengguna</TableHead>
										<TableHead>Peran</TableHead>
										<TableHead>XP</TableHead>
										<TableHead>Keamanan</TableHead>
										<TableHead>Bergabung</TableHead>
										<TableHead className="text-right">Aksi</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{users.map((user) => (
										<TableRow key={user.id}>
											<TableCell>
												<UserIdentity
													user={user}
													isSelf={user.id === currentAdminId}
												/>
											</TableCell>
											<TableCell>
												<Badge variant={ROLE_BADGE_VARIANT[user.role]}>
													{ROLE_LABELS[user.role] ?? user.role}
												</Badge>
											</TableCell>
											<TableCell className="tabular-nums font-medium">
												{user.xpTotal.toLocaleString("id-ID")} XP
											</TableCell>
											<TableCell className="text-xs text-muted-foreground">
												{user.hasPassword ? "Kata sandi aktif" : "OAuth Google"}
											</TableCell>
											<TableCell className="text-xs text-muted-foreground whitespace-nowrap">
												{formatAdminUserDate(user.createdAt)}
											</TableCell>
											<TableCell className="text-right">
												<Button asChild variant="outline" size="sm">
													<Link to={`/admin/users/${user.id}`} state={{ user }}>
														<Eye className="size-3.5" aria-hidden="true" />
														Lihat
													</Link>
												</Button>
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
						loadingLabel="Memuat pengguna lainnya..."
					/>
				</>
			)}
		</section>
	);
}
