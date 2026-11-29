import { LogIn, LogOut, Settings, UserPlus } from "lucide-react";
import { useCallback, useEffect, useId, useRef } from "react";
import { Link, useLocation } from "react-router";
import { Button } from "~/components/ui/button";
import { ROLE_LABELS } from "~/data/nav-config";
import type { UserAccount } from "~/lib/types";
import { cn } from "~/lib/utils";

interface ProfilePopoverProps {
	currentUser: UserAccount;
	onLogout: () => void;
}

export function ProfilePopover({ currentUser, onLogout }: ProfilePopoverProps) {
	const location = useLocation();
	const popoverRef = useRef<HTMLDivElement>(null);
	const popoverId = useId();

	const closePopover = useCallback(() => {
		try {
			popoverRef.current?.hidePopover?.();
		} catch {
			// Ignore if popover is already closed or unsupported
		}
	}, []);

	useEffect(() => {
		const _path = location.pathname;
		if (_path) closePopover();
	}, [location.pathname, closePopover]);

	return (
		<>
			<button
				type="button"
				popoverTarget={popoverId}
				popoverTargetAction="toggle"
				aria-controls={popoverId}
				aria-label={`Menu profil ${currentUser.name}`}
				title={`${currentUser.name} (${ROLE_LABELS[currentUser.role] ?? currentUser.role})`}
				className={cn(
					"relative inline-flex size-10 sm:size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
					currentUser.role === "visitor"
						? "border-border hover:border-primary"
						: "border-primary hover:border-primary-hover",
				)}
			>
				<img
					src={currentUser.avatarUrl || "/images/avatar-profile.svg"}
					alt={`Foto profil ${currentUser.name}`}
					width={44}
					height={44}
					onError={(e) => {
						e.currentTarget.src = "/images/avatar-profile.svg";
					}}
					className="size-full rounded-full object-cover"
				/>
			</button>

			<div
				id={popoverId}
				ref={popoverRef}
				popover="auto"
				className="darasa-profile-popover p-4 gap-3"
			>
				<div className="flex items-center gap-3">
					<img
						src={currentUser.avatarUrl || "/images/avatar-profile.svg"}
						alt=""
						width={40}
						height={40}
						onError={(e) => {
							e.currentTarget.src = "/images/avatar-profile.svg";
						}}
						className="size-10 shrink-0 rounded-full border border-border object-cover"
					/>
					<div className="min-w-0 flex-1">
						<p className="truncate text-sm font-semibold text-foreground">
							{currentUser.name}
						</p>
						<p className="truncate text-xs text-muted-foreground">
							{ROLE_LABELS[currentUser.role] ?? currentUser.role}
						</p>
					</div>
				</div>

				{currentUser.role === "visitor" ? (
					<div className="grid grid-cols-2 gap-2">
						<Button asChild size="sm" className="w-full">
							<Link to="/login" onClick={closePopover}>
								<LogIn className="size-4" aria-hidden="true" />
								Masuk
							</Link>
						</Button>
						<Button asChild variant="outline" size="sm" className="w-full">
							<Link to="/register" onClick={closePopover}>
								<UserPlus className="size-4" aria-hidden="true" />
								Daftar
							</Link>
						</Button>
					</div>
				) : (
					<div className="flex flex-col gap-2">
						<Button asChild variant="outline" className="w-full justify-start">
							<Link to="/settings" onClick={closePopover}>
								<Settings className="size-4" aria-hidden="true" />
								Pengaturan Akun
							</Link>
						</Button>
						<Button
							variant="outline"
							onClick={() => {
								onLogout();
								closePopover();
							}}
							className="w-full justify-start"
						>
							<LogOut className="size-4" aria-hidden="true" />
							Keluar Akun
						</Button>
					</div>
				)}
			</div>
		</>
	);
}
