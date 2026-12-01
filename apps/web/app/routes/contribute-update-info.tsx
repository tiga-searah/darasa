import type { MetaArgs } from "react-router";
import { useDarasa } from "~/context/darasa-store";
import { ContributeSubpageShell } from "~/features/contributions/components/contribute-subpage-shell";
import { UpdateInfoForm } from "~/features/contributions/components/update-info-form";
import { useContributePlaceSelection } from "~/features/contributions/hooks/use-contribute-place";

export function meta(_args: MetaArgs) {
	return [
		{ title: "Perbarui Info | Darasa" },
		{
			name: "description",
			content:
				"Koreksi alamat, jam buka, kisaran harga, nomor kontak, deskripsi, atau kelola foto tempat kuliner di Kabupaten Batang.",
		},
	];
}

export default function ContributeUpdateInfoPage() {
	const {
		currentUser,
		editSuggestions,
		isPlaceCreator,
		suggestPlaceUpdate,
		adminUpdatePlace,
		reviewEditSuggestion,
		addPlacePhoto,
		deletePlacePhoto,
		upsertPlace,
	} = useDarasa();
	const {
		places,
		selectedPlaceId,
		setSelectedPlaceId,
		handleRequestAddNewPlace,
		redirectPath,
	} = useContributePlaceSelection("/contribute/update-info");

	return (
		<ContributeSubpageShell
			title="Perbarui Info"
			description="Koreksi alamat, jam buka, kisaran harga, kontak, deskripsi, usulkan edit ke pembuat tempat, atau kelola foto kuliner."
			redirectPath={redirectPath}
		>
			<UpdateInfoForm
				places={places}
				selectedPlaceId={selectedPlaceId}
				currentUser={currentUser}
				editSuggestions={editSuggestions}
				isPlaceCreator={isPlaceCreator}
				onSelectPlace={setSelectedPlaceId}
				onSuggestUpdate={suggestPlaceUpdate}
				onAdminUpdatePlace={adminUpdatePlace}
				onReviewSuggestion={reviewEditSuggestion}
				onAddPhoto={addPlacePhoto}
				onDeletePhoto={deletePlacePhoto}
				onUpsertPlace={upsertPlace}
				onRequestAddNewPlace={handleRequestAddNewPlace}
			/>
		</ContributeSubpageShell>
	);
}
