import { Check, Clock, GitPullRequest, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { getErrorMessage } from "~/lib/error-messages";
import type {
	PlaceEditSuggestion,
	PlaceEditSuggestionFields,
} from "~/lib/types";

const FIELD_LABELS: Record<keyof PlaceEditSuggestionFields, string> = {
	address: "Alamat",
	openingHours: "Jam Buka",
	priceRange: "Kisaran Harga",
	phone: "Kontak / WhatsApp",
	description: "Deskripsi",
};

interface EditSuggestionsSectionProps {
	title?: string;
	incoming: PlaceEditSuggestion[];
	outgoing?: PlaceEditSuggestion[];
	onReview: (
		suggestionId: string,
		decision: "approved" | "rejected",
		note?: string,
	) => Promise<void>;
}

function SuggestionDiffList({
	suggestion,
}: {
	suggestion: PlaceEditSuggestion;
}) {
	const entries = (
		Object.keys(FIELD_LABELS) as Array<keyof PlaceEditSuggestionFields>
	).filter((key) => suggestion.proposedChanges[key] !== undefined);

	if (entries.length === 0) return null;

	return (
		<dl className="space-y-2 rounded-md border border-border bg-background/60 p-3 text-xs">
			{entries.map((key) => {
				const prevVal = suggestion.previousValues[key] || "—";
				const nextVal = suggestion.proposedChanges[key] || "—";
				return (
					<div key={key} className="space-y-0.5">
						<dt className="font-semibold text-foreground">
							{FIELD_LABELS[key]}
						</dt>
						<dd className="flex flex-col gap-0.5 text-muted-foreground sm:flex-row sm:items-baseline sm:gap-2">
							<span className="line-through opacity-75">{prevVal}</span>
							<span aria-hidden="true" className="hidden sm:inline">
								→
							</span>
							<span className="font-medium text-primary-hover">{nextVal}</span>
						</dd>
					</div>
				);
			})}
		</dl>
	);
}

function StatusBadge({ status }: { status: PlaceEditSuggestion["status"] }) {
	if (status === "approved") {
		return <Badge variant="default">Disetujui</Badge>;
	}
	if (status === "rejected") {
		return <Badge variant="destructive">Ditolak</Badge>;
	}
	return <Badge variant="yellow">Menunggu Persetujuan</Badge>;
}

export function EditSuggestionsSection({
	title = "Usulan Edit Tempat",
	incoming,
	outgoing = [],
	onReview,
}: EditSuggestionsSectionProps) {
	const [busyId, setBusyId] = useState<string | null>(null);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	if (incoming.length === 0 && outgoing.length === 0) {
		return null;
	}

	const handleDecision = async (
		id: string,
		decision: "approved" | "rejected",
	) => {
		if (busyId) return;
		setBusyId(id);
		setErrorMsg(null);
		try {
			await onReview(id, decision);
		} catch (err) {
			setErrorMsg(getErrorMessage(err, "Gagal memproses usulan edit."));
		} finally {
			setBusyId(null);
		}
	};

	return (
		<section aria-label={title} className="space-y-4">
			<div className="flex items-center gap-2">
				<GitPullRequest className="size-4 text-primary" aria-hidden="true" />
				<h2 className="text-base font-bold tracking-tight text-foreground">
					{title}
				</h2>
			</div>

			{errorMsg ? (
				<div
					role="alert"
					className="rounded-md border border-secondary-red/40 bg-red-soft px-3.5 py-2.5 text-xs font-medium text-red-text"
				>
					{errorMsg}
				</div>
			) : null}

			{incoming.length > 0 ? (
				<div className="space-y-3">
					<p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
						Usulan Masuk untuk Ditinjau ({incoming.length})
					</p>
					<ul className="space-y-3">
						{incoming.map((item) => {
							const isBusy = busyId === item.id;
							return (
								<li
									key={item.id}
									className="rounded-lg border border-border bg-card p-4 space-y-3"
								>
									<div className="flex flex-wrap items-start justify-between gap-2">
										<div className="space-y-0.5">
											<Link
												to={`/places/${item.placeSlug}`}
												className="text-sm font-bold text-foreground hover:text-primary hover:underline"
											>
												{item.placeName}
											</Link>
											<p className="text-xs text-muted-foreground">
												Diusulkan oleh{" "}
												<strong className="font-semibold text-foreground">
													{item.proposerName}
												</strong>
											</p>
										</div>
										<StatusBadge status={item.status} />
									</div>

									<SuggestionDiffList suggestion={item} />

									{item.note ? (
										<p className="text-xs text-muted-foreground italic">
											Catatan: “{item.note}”
										</p>
									) : null}

									{item.status === "pending" ? (
										<div className="flex flex-wrap justify-end gap-2 pt-1">
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="flex-1 sm:flex-initial"
												disabled={isBusy}
												onClick={() => handleDecision(item.id, "rejected")}
											>
												<X className="size-3.5" aria-hidden="true" />
												Tolak
											</Button>
											<Button
												type="button"
												size="sm"
												className="flex-1 sm:flex-initial"
												disabled={isBusy}
												onClick={() => handleDecision(item.id, "approved")}
											>
												<Check className="size-3.5" aria-hidden="true" />
												{isBusy ? "Memproses..." : "Setujui & Terapkan"}
											</Button>
										</div>
									) : null}
								</li>
							);
						})}
					</ul>
				</div>
			) : null}

			{outgoing.length > 0 ? (
				<div className="space-y-3">
					<p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
						Usulan Edit yang Anda Kirim ({outgoing.length})
					</p>
					<ul className="space-y-3">
						{outgoing.map((item) => (
							<li
								key={item.id}
								className="rounded-lg border border-border bg-card p-4 space-y-2.5"
							>
								<div className="flex flex-wrap items-start justify-between gap-2">
									<div className="space-y-0.5">
										<Link
											to={`/places/${item.placeSlug}`}
											className="text-sm font-bold text-foreground hover:text-primary hover:underline"
										>
											{item.placeName}
										</Link>
										<p className="flex items-center gap-1 text-xs text-muted-foreground">
											<Clock className="size-3" aria-hidden="true" />
											Ditujukan ke {item.targetUserName}
										</p>
									</div>
									<StatusBadge status={item.status} />
								</div>

								<SuggestionDiffList suggestion={item} />

								{item.note ? (
									<p className="text-xs text-muted-foreground italic">
										Catatan: “{item.note}”
									</p>
								) : null}
							</li>
						))}
					</ul>
				</div>
			) : null}
		</section>
	);
}
