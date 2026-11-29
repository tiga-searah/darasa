import { Lock } from "lucide-react";
import { Link } from "react-router";
import { AdminUsersTab } from "~/components/admin/admin-users-tab";
import { Button } from "~/components/ui/button";
import { useDarasa } from "~/context/darasa-store";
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
			<div className="space-y-6 pb-8">
				<header className="space-y-1 border-b border-border pb-5">
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						Halaman Khusus Administrator Kurasi
					</h1>
					<p className="max-w-2xl text-sm text-muted-foreground">
						Pengelolaan akun dan data pengguna hanya dapat diakses oleh akun
						administrator.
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
								Masuk menggunakan akun administrator untuk mengelola akun dan
								peran pengguna Darasa.
							</p>
						</div>
					</div>

					<Button asChild>
						<Link to="/login?redirect=/admin/users">
							Masuk sebagai Administrator
						</Link>
					</Button>
				</section>
			</div>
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
