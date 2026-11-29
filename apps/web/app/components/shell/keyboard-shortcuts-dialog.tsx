import { Fragment, useId } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "~/components/ui/dialog";
import {
	KEYBOARD_SHORTCUT_GROUPS,
	type KeyJoiner,
	type ShortcutGroup,
} from "~/lib/keyboard-shortcuts";
import { cn } from "~/lib/utils";

interface KeyboardShortcutsDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	singleKeyEnabled: boolean;
	onToggleSingleKeyEnabled: (next: boolean) => void;
}

const JOINER_LABEL: Record<KeyJoiner, string> = {
	"+": "+",
	lalu: "lalu",
	"/": "/",
};

function ShortcutGroupList({
	group,
	singleKeyEnabled,
}: {
	group: ShortcutGroup;
	singleKeyEnabled: boolean;
}) {
	return (
		<section className="space-y-2.5">
			<h3 className="text-sm font-semibold text-foreground">{group.title}</h3>
			<dl className="divide-y divide-border/70 border-t border-border">
				{group.items.map((item) => {
					const mutedByToggle = item.isCharacterShortcut && !singleKeyEnabled;
					const joiner = item.joiner ?? "+";
					return (
						<div
							key={item.description}
							className={cn(
								"flex items-center justify-between gap-4 py-2.5 text-sm",
								mutedByToggle && "opacity-50",
							)}
						>
							<dt className="text-muted-foreground">{item.description}</dt>
							<dd className="flex shrink-0 items-center gap-1.5">
								{item.keys.map((keyLabel, idx) => (
									<Fragment key={`${item.description}-${keyLabel}`}>
										{idx > 0 ? (
											<span
												aria-hidden="true"
												className="text-xs text-muted-foreground"
											>
												{JOINER_LABEL[joiner]}
											</span>
										) : null}
										<kbd className="inline-flex min-w-6.5 items-center justify-center rounded-[6px] border border-border border-b-2 bg-muted/75 px-1.5 py-0.5 text-xs font-semibold text-foreground">
											{keyLabel}
										</kbd>
									</Fragment>
								))}
							</dd>
						</div>
					);
				})}
			</dl>
		</section>
	);
}

export function KeyboardShortcutsDialog({
	open,
	onOpenChange,
	singleKeyEnabled,
	onToggleSingleKeyEnabled,
}: KeyboardShortcutsDialogProps) {
	const switchLabelId = useId();
	const switchHintId = useId();

	const [searchGroup, navGroup, shelfGroup] = KEYBOARD_SHORTCUT_GROUPS;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="w-[min(92dvw,680px)]">
				<DialogHeader>
					<DialogTitle>Pintasan Keyboard</DialogTitle>
					<DialogDescription>
						Navigasi cepat antar halaman, pencarian, dan rak kuliner Darasa.
					</DialogDescription>
				</DialogHeader>

				<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-x-8">
					<div className="space-y-6">
						{searchGroup ? (
							<ShortcutGroupList
								group={searchGroup}
								singleKeyEnabled={singleKeyEnabled}
							/>
						) : null}
						{shelfGroup ? (
							<ShortcutGroupList
								group={shelfGroup}
								singleKeyEnabled={singleKeyEnabled}
							/>
						) : null}
					</div>

					<div>
						{navGroup ? (
							<ShortcutGroupList
								group={navGroup}
								singleKeyEnabled={singleKeyEnabled}
							/>
						) : null}
					</div>
				</div>

				<div className="flex items-center justify-between gap-4 border-t border-border pt-4">
					<div className="space-y-0.5">
						<p
							id={switchLabelId}
							className="text-sm font-medium text-foreground"
						>
							Pintasan huruf tunggal
						</p>
						<p id={switchHintId} className="text-xs text-muted-foreground">
							Nonaktifkan /, ?, [, dan G jika bentrok dengan pembaca layar.
						</p>
					</div>
					<button
						type="button"
						role="switch"
						aria-checked={singleKeyEnabled}
						aria-labelledby={switchLabelId}
						aria-describedby={switchHintId}
						onClick={() => onToggleSingleKeyEnabled(!singleKeyEnabled)}
						className="inline-flex min-h-11 min-w-12 shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
					>
						<span
							aria-hidden="true"
							className={cn(
								"relative inline-flex h-7 w-12 items-center rounded-full border transition-colors",
								singleKeyEnabled
									? "border-primary bg-primary"
									: "border-input bg-muted",
							)}
						>
							<span
								className={cn(
									"inline-block size-5 rounded-full bg-card shadow-xs transition-transform",
									singleKeyEnabled ? "translate-x-6" : "translate-x-1",
								)}
							/>
						</span>
					</button>
				</div>
			</DialogContent>
		</Dialog>
	);
}
