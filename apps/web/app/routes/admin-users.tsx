import { useDarasa } from "~/context/darasa-store";
import { AdminAccessGuard } from "~/features/admin/components/admin-access-guard";
import { AdminUsersTab } from "~/features/admin/components/admin-users-tab";
import type { Route } from "./+types/admin-users";

export function meta(_args: Route.MetaArgs) {
	return [
		{ title: "Kelola Pengguna | Admin | Darasa" },
		{
			name: "description",
			content:
				"Cari akun pengguna, filter peran, dan kelola data pengguna di Darasa.",
		},
	];
}

export default function AdminUsersPage() {
	const { hydrated, currentUser } = useDarasa();

	if (!hydrated) {
		return (
			<section
				aria-busy="true"
				aria-label="Memuat daftar pengguna"
				className="space-y-6 pb-8"
			>
				<div className="space-y-2 border-b border-border pb-5">
					<div className="h-8 w-64 max-w-full rounded-[6px] bg-muted animate-pulse" />
					<div className="h-4 w-96 max-w-full rounded-[6px] bg-muted animate-pulse" />
				</div>
				<div className="space-y-3">
					<div className="h-11 rounded-md bg-muted animate-pulse" />
					<div className="h-14 rounded-md bg-muted animate-pulse" />
					<div className="h-14 rounded-md bg-muted animate-pulse" />
				</div>
			</section>
		);
	}

	if (currentUser.role !== "admin") {
		return (
			<AdminAccessGuard
				headerDescription="Pengelolaan akun dan data pengguna hanya dapat diakses oleh akun administrator."
				bodyDescription="Masuk menggunakan akun administrator untuk mengelola akun dan peran pengguna Darasa."
				redirectTo="/admin/users"
			/>
		);
	}

	return (
		<div className="space-y-6 pb-8">
			<header className="space-y-1.5 border-b border-border pb-5">
				<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
					Kelola Pengguna
				</h1>
				<p className="max-w-2xl text-sm sm:text-base text-muted-foreground">
					Cari akun, filter berdasarkan peran, serta tinjau atau perbarui data
					pengguna di Darasa.
				</p>
			</header>

			<AdminUsersTab currentAdminId={currentUser.id} />
		</div>
	);
}
