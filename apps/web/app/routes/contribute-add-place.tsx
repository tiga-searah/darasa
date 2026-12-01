import { useCallback, useEffect, useRef, useState } from "react";
import { type MetaArgs, useSearchParams } from "react-router";
import { useDarasa } from "~/context/darasa-store";
import {
	type AddPlaceDraft,
	AddPlaceForm,
} from "~/features/contributions/components/add-place-form";
import { ContributeSubpageShell } from "~/features/contributions/components/contribute-subpage-shell";
import {
	clearAddPlaceDraft,
	createDefaultAddPlaceDraft,
	loadAddPlaceDraft,
	saveAddPlaceDraft,
} from "~/features/contributions/utils/add-place-draft-storage";

export function meta(_args: MetaArgs) {
	return [
		{ title: "Tambah Tempat Kuliner | Darasa" },
		{
			name: "description",
			content:
				"Daftarkan warung, kedai, atau usaha kuliner baru di Kabupaten Batang ke direktori komunitas Darasa.",
		},
	];
}

export default function ContributeAddPlacePage() {
	const { submitPlace } = useDarasa();
	const [searchParams] = useSearchParams();
	const prefillName = searchParams.get("name")?.trim() ?? "";

	const [draft, setDraft] = useState<AddPlaceDraft>(() =>
		createDefaultAddPlaceDraft(prefillName),
	);
	const [draftLoaded, setDraftLoaded] = useState(false);
	const initialPrefillRef = useRef(prefillName);
	const lastPrefillRef = useRef(prefillName);

	useEffect(() => {
		const saved = loadAddPlaceDraft();
		const initialPrefill = initialPrefillRef.current;
		if (saved) {
			setDraft(
				!saved.name && initialPrefill
					? { ...saved, name: initialPrefill }
					: saved,
			);
		}
		setDraftLoaded(true);
	}, []);

	useEffect(() => {
		if (!draftLoaded) return;
		if (prefillName && prefillName !== lastPrefillRef.current) {
			lastPrefillRef.current = prefillName;
			setDraft((prev: AddPlaceDraft) =>
				prev.name ? prev : { ...prev, name: prefillName },
			);
			return;
		}
		lastPrefillRef.current = prefillName;
	}, [draftLoaded, prefillName]);

	useEffect(() => {
		if (!draftLoaded) return;
		saveAddPlaceDraft(draft);
	}, [draft, draftLoaded]);

	const handleResetDraft = useCallback(() => {
		clearAddPlaceDraft();
		setDraft(createDefaultAddPlaceDraft());
	}, []);

	const redirectPath = prefillName
		? `/contribute/add-place?name=${encodeURIComponent(prefillName)}`
		: "/contribute/add-place";

	return (
		<ContributeSubpageShell
			title="Tambah Tempat Kuliner"
			description="Daftarkan warung, kedai, atau usaha kuliner baru di Kabupaten Batang ke peta komunitas."
			redirectPath={redirectPath}
		>
			<AddPlaceForm
				draft={draft}
				onChangeDraft={setDraft}
				onSubmitPlace={submitPlace}
				onResetDraft={handleResetDraft}
			/>
		</ContributeSubpageShell>
	);
}
