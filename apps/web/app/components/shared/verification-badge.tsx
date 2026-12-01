import { BadgeCheck, ShieldCheck } from "lucide-react";
import type { VerificationStatus } from "~/lib/types";
import { cn } from "~/lib/utils";

interface VerificationBadgeProps {
	status: VerificationStatus;
}

const VERIFICATION_META: Record<
	VerificationStatus,
	{
		label: string;
		icon?: typeof BadgeCheck;
		className: string;
	}
> = {
	owner_verified: {
		label: "Terverifikasi Pemilik",
		icon: ShieldCheck,
		className: "font-semibold text-primary",
	},
	community_verified: {
		label: "Terverifikasi Komunitas",
		icon: BadgeCheck,
		className: "font-medium text-primary",
	},
	unverified: {
		label: "Belum Terverifikasi",
		className: "font-medium text-muted-foreground",
	},
};

/** Displays place verification status as a plain inline icon + label without a box wrapper. */
export function VerificationBadge({ status }: VerificationBadgeProps) {
	const meta = VERIFICATION_META[status] ?? VERIFICATION_META.unverified;
	const Icon = meta.icon;

	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 text-xs leading-none whitespace-nowrap",
				meta.className,
			)}
		>
			{Icon ? <Icon className="size-3.5 shrink-0" aria-hidden="true" /> : null}
			<span>{meta.label}</span>
		</span>
	);
}
