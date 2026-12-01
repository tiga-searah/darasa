import { ArrowLeft, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { VerificationBadge } from "~/components/shared/verification-badge";
import { Button } from "~/components/ui/button";
import { useDarasa } from "~/context/darasa-store";
import { AdminAccessGuard } from "~/features/admin/components/admin-access-guard";
import { AdminEditPlaceForm } from "~/features/admin/components/admin-edit-place-form";
import { api } from "~/lib/api-client";
import { mapApiPlaceDetail } from "~/lib/api-mappers";
import type { Route } from "./+types/admin-edit-place";

export function meta(_args: Route.MetaArgs) {
	return [
		{ title: "Admin | Darasa" },
		{
			name: "description",
			content:
				"Ubah seluruh informasi tempat kuliner dan kelola galeri fotonya sebagai administrator Darasa.",
		},
	];
}

export default function AdminEditPlacePage() {
	const { slug = "" } = useParams();
	const {
		hydrated,
		currentUser,
		places,
		adminUpdatePlace,
		addPlacePhoto,
		deletePlacePhoto,
		upsertPlace,
	} = useDarasa();

	const place = places.find((p) => p.slug === slug || p.id === slug);
	const [detailLoading, setDetailLoading] = useState(false);

	useEffect(() => {
		if (!hydrated || currentUser.role !== "admin" || !slug) return;
		if (place && place.photoItems !== undefined) return;
		let cancelled = false;
		if (!place) setDetailLoading(true);
		api.places
			.detail(place?.slug ?? slug)
			.then((res) => {
				if (cancelled) return;
				upsertPlace(mapApiPlaceDetail(res.data, place?.reviews));
			})
			.catch(() => {})
			.finally(() => {
				if (!cancelled) setDetailLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [hydrated, currentUser.role, slug, place, upsertPlace]);

	if (!hydrated || (currentUser.role === "admin" && !place && detailLoading)) {
		return (
			<section
				aria-busy="true"
				aria-label="Memuat editor tempat"
				className="space-y-8 pb-10"
			>
				<div className="space-y-2 border-b border-border pb-6">
					<div className="h-5 w-48 rounded-[6px] bg-muted" />
					<div className="h-8 w-72 max-w-full rounded-[6px] bg-muted" />
				</div>
				<div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
					<div className="lg:col-span-7 h-130 rounded-lg bg-muted" />
					<div className="lg:col-span-5 h-95 rounded-lg bg-muted" />
				</div>
			</section>
		);
	}

	if (currentUser.role !== "admin") {
		return (
			<AdminAccessGuard
				headerDescription="Hanya akun administrator yang dapat mengubah informasi dan galeri foto tempat secara langsung."
				bodyDescription="Masuk menggunakan akun administrator untuk membuka halaman edit tempat ini."
				redirectTo={`/admin/places/${slug}/edit`}
			/>
		);
	}

	if (!place) {
		return (
			<div className="space-y-6 pb-10">
				<header className="space-y-2 border-b border-border pb-5">
					<div>
						<Link
							to="/admin?tab=places"
							className="inline-flex min-h-11 items-center gap-2.5 rounded-[6px] text-base font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
							<span>Kembali</span>
						</Link>
					</div>
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						Tempat Tidak Ditemukan
					</h1>
				</header>

				<p className="max-w-xl text-sm text-muted-foreground">
					Data tempat kuliner tersebut tidak tersedia atau belum dimuat.
				</p>
				<Button asChild size="lg" className="text-base">
					<Link to="/admin?tab=places">
						<ArrowLeft className="size-5" aria-hidden="true" />
						Kembali
					</Link>
				</Button>
			</div>
		);
	}

	return (
		<div className="space-y-6 pb-8">
			<header className="space-y-2 border-b border-border pb-5">
				<div>
					<Link
						to="/admin?tab=places"
						className="inline-flex min-h-11 items-center gap-2.5 rounded-[6px] text-base font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
						<span>Kembali</span>
					</Link>
				</div>

				<div className="flex flex-wrap items-start justify-between gap-4">
					<div className="space-y-1.5">
						<div className="flex flex-wrap items-center gap-2.5">
							<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
								Edit Info: {place.name}
							</h1>
							<VerificationBadge status={place.verificationStatus} />
						</div>
						<p className="max-w-2xl text-sm text-muted-foreground">
							Perbarui informasi kuliner, lokasi peta, dan galeri foto secara
							langsung sebagai administrator.
						</p>
					</div>

					<Button asChild variant="outline" className="w-full sm:w-auto">
						<Link to={`/places/${place.slug}`}>
							<ExternalLink className="size-4" aria-hidden="true" />
							Lihat Halaman Tempat
						</Link>
					</Button>
				</div>
			</header>

			<AdminEditPlaceForm
				key={place.id}
				place={place}
				onUpdatePlace={adminUpdatePlace}
				onAddPhoto={addPlacePhoto}
				onDeletePhoto={deletePlacePhoto}
			/>
		</div>
	);
}
