export const SINGLE_KEY_SHORTCUTS_STORAGE_KEY = "darasa:single-key-shortcuts";

export type KeyJoiner = "+" | "lalu" | "/";

export interface ShortcutEntry {
	keys: string[];
	joiner?: KeyJoiner;
	description: string;
	isCharacterShortcut?: boolean;
}

export interface ShortcutGroup {
	title: string;
	items: ShortcutEntry[];
}

export const KEYBOARD_SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
	{
		title: "Pencarian & Dialog",
		items: [
			{
				keys: ["Ctrl / ⌘", "K"],
				joiner: "+",
				description: "Fokus ke pencarian global",
			},
			{
				keys: ["/"],
				description: "Fokus cepat ke pencarian",
				isCharacterShortcut: true,
			},
			{
				keys: ["?"],
				description: "Buka atau tutup daftar pintasan",
				isCharacterShortcut: true,
			},
			{
				keys: ["Esc"],
				description: "Tutup saran pencarian atau dialog",
			},
		],
	},
	{
		title: "Pindah Halaman",
		items: [
			{
				keys: ["G", "H"],
				joiner: "lalu",
				description: "Beranda",
				isCharacterShortcut: true,
			},
			{
				keys: ["G", "E"],
				joiner: "lalu",
				description: "Jelajah Kuliner",
				isCharacterShortcut: true,
			},
			{
				keys: ["G", "G"],
				joiner: "lalu",
				description: "Hidden Gems",
				isCharacterShortcut: true,
			},
			{
				keys: ["G", "C"],
				joiner: "lalu",
				description: "Kontribusi",
				isCharacterShortcut: true,
			},
			{
				keys: ["G", "B"],
				joiner: "lalu",
				description: "Disimpan",
				isCharacterShortcut: true,
			},
			{
				keys: ["G", "S"],
				joiner: "lalu",
				description: "Pengaturan Akun",
				isCharacterShortcut: true,
			},
		],
	},
	{
		title: "Rak, Fokus & Gulir",
		items: [
			{
				keys: ["["],
				description: "Ciutkan atau perluas sidebar",
				isCharacterShortcut: true,
			},
			{
				keys: ["Tab", "Shift + Tab"],
				joiner: "/",
				description: "Pindah fokus antar kartu dan kontrol",
			},
			{
				keys: ["←", "→"],
				joiner: "/",
				description: "Geser slide populer atau rak beranda",
			},
			{
				keys: ["↑", "↓"],
				joiner: "/",
				description: "Pilih saran di pencarian global",
			},
			{
				keys: ["Home", "End"],
				joiner: "/",
				description: "Lompat ke awal atau akhir rak",
			},
		],
	},
];

const NAVIGATION_CHORD_ROUTES: Record<string, string> = {
	h: "/",
	e: "/explore",
	g: "/hidden-gem",
	c: "/contribute",
	b: "/bookmarks",
	s: "/settings",
};

export function resolveNavigationChordTarget(key: string): string | null {
	return NAVIGATION_CHORD_ROUTES[key.toLowerCase()] ?? null;
}

export function isTextEntryElement(target: EventTarget | null): boolean {
	if (!target || typeof target !== "object") return false;
	const el = target as {
		tagName?: string;
		isContentEditable?: boolean;
		getAttribute?: (name: string) => string | null;
	};
	if (el.isContentEditable) return true;
	const tag = el.tagName?.toUpperCase();
	if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
		return true;
	}
	return el.getAttribute?.("role") === "textbox";
}

export function hasOpenModalLayer(): boolean {
	if (typeof document === "undefined") return false;
	return Boolean(
		document.querySelector(
			'[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [data-slot="bottom-sheet-content"][data-state="open"]',
		),
	);
}

export function getSingleKeyShortcutsEnabled(): boolean {
	if (typeof window === "undefined") return true;
	try {
		return (
			window.localStorage.getItem(SINGLE_KEY_SHORTCUTS_STORAGE_KEY) !== "false"
		);
	} catch {
		return true;
	}
}

export function setSingleKeyShortcutsEnabled(enabled: boolean): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(
			SINGLE_KEY_SHORTCUTS_STORAGE_KEY,
			enabled ? "true" : "false",
		);
	} catch {
		// Ignore storage quota / privacy mode errors
	}
}
