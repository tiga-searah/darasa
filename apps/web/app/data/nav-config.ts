import type { LucideIcon } from "lucide-react";

export interface NavItem {
	readonly to: string;
	readonly label: string;
	readonly mobileLabel?: string;
	readonly icon: LucideIcon;
	readonly badge?: string;
}

export const ROLE_LABELS: Readonly<Record<string, string>> = {
	visitor: "Pengunjung",
	user: "Warga Terdaftar",
	owner: "Pemilik Usaha",
	admin: "Administrator",
};

export const SHORT_ROLE_LABELS: Readonly<Record<string, string>> = {
	visitor: "Tamu",
	user: "Warga",
	owner: "Pemilik",
	admin: "Admin",
};

export const GITHUB_REPO_URL = "https://github.com/tiga-searah/darasa";
