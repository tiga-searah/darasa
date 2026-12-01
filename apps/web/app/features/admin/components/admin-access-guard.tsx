import { Lock } from "lucide-react";
import { Link } from "react-router";
import { Button } from "~/components/ui/button";

interface AdminAccessGuardProps {
	headerDescription: string;
	bodyDescription: string;
	redirectTo: string;
}

export function AdminAccessGuard({
	headerDescription,
	bodyDescription,
	redirectTo,
}: AdminAccessGuardProps) {
	return (
		<div className="space-y-6 pb-10">
			<header className="space-y-1 border-b border-border pb-5">
				<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
					Halaman Khusus Administrator Kurasi
				</h1>
				<p className="max-w-2xl text-sm text-muted-foreground">
					{headerDescription}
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
						<p className="text-sm text-muted-foreground">{bodyDescription}</p>
					</div>
				</div>

				<Button asChild>
					<Link to={`/login?redirect=${encodeURIComponent(redirectTo)}`}>
						Masuk sebagai Administrator
					</Link>
				</Button>
			</section>
		</div>
	);
}
