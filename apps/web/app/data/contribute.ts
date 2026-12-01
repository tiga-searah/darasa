import type { LucideIcon } from "lucide-react";
import { MapPinPlus, MessageSquarePlus, PencilLine } from "lucide-react";
import { XP_REWARDS } from "./contribute-xp";

export type ContributeActionId = "add_place" | "write_review" | "update_info";

export interface ContributeActionMeta {
	readonly id: ContributeActionId;
	readonly to: string;
	readonly label: string;
	readonly shortDesc: string;
	readonly xpReward: number;
	readonly icon: LucideIcon;
}

export const CONTRIBUTE_ACTIONS: readonly ContributeActionMeta[] = [
	{
		id: "add_place",
		to: "/contribute/add-place",
		label: "Tambah Tempat",
		shortDesc: "Daftarkan warung atau kedai baru ke peta",
		xpReward: XP_REWARDS.place,
		icon: MapPinPlus,
	},
	{
		id: "write_review",
		to: "/contribute/write-review",
		label: "Tulis Ulasan",
		shortDesc: "Beri bintang dan ceritakan rasa serta porsi",
		xpReward: XP_REWARDS.review,
		icon: MessageSquarePlus,
	},
	{
		id: "update_info",
		to: "/contribute/update-info",
		label: "Perbarui Info",
		shortDesc: "Koreksi alamat, jam buka, harga, kontak, atau tambah foto",
		xpReward: XP_REWARDS.edit,
		icon: PencilLine,
	},
];

export const RATING_LABELS: Readonly<Record<number, string>> = {
	1: "Kurang",
	2: "Cukup",
	3: "Lumayan",
	4: "Enak",
	5: "Sangat Enak",
};

export const REVIEW_MAX_LENGTH = 2000;

export const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_LEGALITY_DOC_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_LEGALITY_MIME_TYPES = [
	"application/pdf",
	"image/jpeg",
	"image/png",
	"image/webp",
] as const;
