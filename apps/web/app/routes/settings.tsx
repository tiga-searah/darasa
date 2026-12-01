import {
	AlertCircle,
	Camera,
	CheckCircle2,
	KeyRound,
	Lock,
	LogIn,
	RotateCcw,
	Save,
	Trash2,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import { Image } from "~/components/ui/image";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { PasswordInput } from "~/components/ui/password-input";
import { useDarasa } from "~/context/darasa-store";
import { getErrorMessage } from "~/lib/error-messages";
import { readImageFiles } from "~/lib/media-files";
import type { Route } from "./+types/settings";

export function meta(_args: Route.MetaArgs) {
	return [
		{ title: "Pengaturan Akun | Darasa" },
		{
			name: "description",
			content:
				"Kelola foto profil, nama tampilan, alamat email, dan kata sandi akun Darasa Anda.",
		},
	];
}

function formatJoinedDate(iso?: string): string {
	if (!iso) return "Baru bergabung";
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "Baru bergabung";
	return date.toLocaleDateString("id-ID", {
		day: "numeric",
		month: "long",
		year: "numeric",
	});
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ProfileFormValues {
	name: string;
	email: string;
}

interface PasswordFormValues {
	currentPassword: string;
	newPassword: string;
	confirmPassword: string;
}

export default function SettingsPage() {
	const { hydrated, currentUser, updateAccountProfile, updateAccountPassword } =
		useDarasa();

	const [avatarDraft, setAvatarDraft] = useState<string | null | undefined>(
		undefined,
	);
	const [profileError, setProfileError] = useState<string | null>(null);
	const [profileNotice, setProfileNotice] = useState<string | null>(null);
	const [passwordError, setPasswordError] = useState<string | null>(null);
	const [passwordNotice, setPasswordNotice] = useState<string | null>(null);

	const profileForm = useForm<ProfileFormValues>({
		defaultValues: {
			name: currentUser.name,
			email: currentUser.email,
		},
	});

	const passwordForm = useForm<PasswordFormValues>({
		defaultValues: {
			currentPassword: "",
			newPassword: "",
			confirmPassword: "",
		},
	});

	const watchedProfile = useWatch({ control: profileForm.control });
	const fileInputRef = useRef<HTMLInputElement>(null);
	const nameId = useId();
	const emailId = useId();
	const currentPassId = useId();
	const newPassId = useId();
	const confirmPassId = useId();

	const { reset: resetProfileForm } = profileForm;
	useEffect(() => {
		resetProfileForm({
			name: currentUser.name,
			email: currentUser.email,
		});
		setAvatarDraft(undefined);
	}, [currentUser.name, currentUser.email, resetProfileForm]);

	if (!hydrated) {
		return (
			<section
				aria-busy="true"
				aria-label="Memuat pengaturan akun"
				className="space-y-8 pb-10"
			>
				<div className="space-y-2 border-b border-border pb-6">
					<div className="h-8 w-56 rounded-[6px] bg-muted" />
					<div className="h-4 w-80 max-w-full rounded-[6px] bg-muted" />
				</div>
				<div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
					<div className="lg:col-span-7 h-105 rounded-lg bg-muted" />
					<div className="lg:col-span-5 h-105 rounded-lg bg-muted" />
				</div>
			</section>
		);
	}

	if (currentUser.role === "visitor") {
		return (
			<div className="space-y-6 pb-10">
				<header className="space-y-1 border-b border-border pb-5">
					<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
						Pengaturan Akun
					</h1>
					<p className="max-w-2xl text-sm text-muted-foreground">
						Masuk terlebih dahulu untuk mengubah foto profil, nama tampilan,
						alamat email, dan keamanan akun.
					</p>
				</header>

				<section className="max-w-2xl space-y-5 pt-2">
					<div className="flex items-start gap-3.5">
						<span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary-hover">
							<Lock className="size-5" aria-hidden="true" />
						</span>
						<div className="space-y-1">
							<h2 className="text-base font-semibold text-foreground">
								Sesi Akun Diperlukan
							</h2>
							<p className="text-sm text-muted-foreground leading-relaxed">
								Anda sedang mengakses Darasa sebagai pengunjung. Masuk atau
								daftarkan akun untuk menyimpan perubahan profil dan preferensi
								keamanan Anda.
							</p>
						</div>
					</div>

					<div className="flex flex-wrap items-center gap-3 pt-1">
						<Button asChild>
							<Link to="/login?redirect=/settings">
								<LogIn className="size-4" aria-hidden="true" />
								Masuk Akun
							</Link>
						</Button>
						<Button asChild variant="outline">
							<Link to="/register?redirect=/settings">Daftar Baru</Link>
						</Button>
					</div>
				</section>
			</div>
		);
	}

	const previewAvatarUrl =
		avatarDraft !== undefined
			? avatarDraft || "/images/avatar-profile.svg"
			: currentUser.avatarUrl || "/images/avatar-profile.svg";

	const trimmedName = (watchedProfile.name ?? currentUser.name).trim();
	const trimmedEmail = (watchedProfile.email ?? currentUser.email).trim();
	const hasProfileChanges =
		trimmedName !== currentUser.name ||
		trimmedEmail !== currentUser.email ||
		avatarDraft !== undefined;

	const handleAvatarPick = async (files: FileList | null) => {
		if (!files || files.length === 0) return;
		const { urls, error } = await readImageFiles([files[0]]);
		if (error || urls.length === 0) {
			setProfileError(error ?? "Gagal membaca gambar foto profil.");
			return;
		}
		setProfileError(null);
		setProfileNotice(null);
		setAvatarDraft(urls[0]);
	};

	const handleResetProfile = () => {
		profileForm.reset({
			name: currentUser.name,
			email: currentUser.email,
		});
		setAvatarDraft(undefined);
		setProfileError(null);
		setProfileNotice(null);
	};

	const onSubmitProfile = profileForm.handleSubmit(async (values) => {
		setProfileError(null);
		setProfileNotice(null);

		const cleanName = values.name.trim();
		const cleanEmail = values.email.trim();
		if (!cleanName) {
			setProfileError("Nama lengkap wajib diisi.");
			return;
		}
		if (!EMAIL_PATTERN.test(cleanEmail)) {
			setProfileError("Masukkan alamat email yang valid.");
			return;
		}

		try {
			await updateAccountProfile({
				name: cleanName,
				email: cleanEmail,
				...(avatarDraft !== undefined ? { avatarDataUrl: avatarDraft } : {}),
			});
			setAvatarDraft(undefined);
			setProfileNotice("Perubahan profil akun berhasil disimpan.");
		} catch (err) {
			setProfileError(
				getErrorMessage(err, "Gagal menyimpan perubahan profil."),
			);
		}
	});

	const onSubmitPassword = passwordForm.handleSubmit(async (values) => {
		setPasswordError(null);
		setPasswordNotice(null);

		if (currentUser.hasPassword !== false && !values.currentPassword) {
			setPasswordError("Masukkan kata sandi saat ini terlebih dahulu.");
			return;
		}
		if (values.newPassword.length < 6) {
			setPasswordError("Kata sandi baru minimal 6 karakter.");
			return;
		}
		if (values.newPassword !== values.confirmPassword) {
			setPasswordError("Konfirmasi kata sandi baru tidak cocok.");
			return;
		}

		try {
			await updateAccountPassword({
				currentPassword: values.currentPassword || undefined,
				newPassword: values.newPassword,
			});
			passwordForm.reset({
				currentPassword: "",
				newPassword: "",
				confirmPassword: "",
			});
			setPasswordNotice("Kata sandi akun berhasil diperbarui.");
		} catch (err) {
			setPasswordError(getErrorMessage(err, "Gagal memperbarui kata sandi."));
		}
	});

	const providersLabel =
		currentUser.linkedProviders && currentUser.linkedProviders.length > 0
			? currentUser.linkedProviders
					.map((p) => (p === "google" ? "Google" : p))
					.join(", ")
			: "Email & Kata Sandi";

	const isSavingProfile = profileForm.formState.isSubmitting;
	const isSavingPassword = passwordForm.formState.isSubmitting;

	return (
		<div className="space-y-8 pb-10">
			<header className="space-y-1.5 border-b border-border pb-6">
				<h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-foreground leading-tight">
					Pengaturan Akun
				</h1>
				<p className="max-w-2xl text-sm text-muted-foreground">
					Kelola foto profil, nama tampilan, alamat email, dan keamanan kata
					sandi akun Darasa Anda.
				</p>
			</header>

			<div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
				<section
					aria-labelledby="settings-profile-heading"
					className="lg:col-span-7 space-y-6 self-start border-b border-border pb-8 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-10"
				>
					<div className="space-y-1">
						<h2
							id="settings-profile-heading"
							className="text-lg font-semibold text-foreground"
						>
							Identitas &amp; Foto Profil
						</h2>
						<p className="text-sm text-muted-foreground">
							Informasi ini tampil pada ulasan, kontribusi tempat, dan popover
							profil Anda.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-4 border-b border-border pb-6">
						<Image
							src={previewAvatarUrl}
							alt={`Foto profil ${currentUser.name}`}
							width={72}
							height={72}
							fallbackSrc="/images/avatar-profile.svg"
							className="size-18 shrink-0 rounded-full border border-border bg-muted object-cover"
						/>
						<div className="min-w-0 flex-1 space-y-2.5">
							<input
								ref={fileInputRef}
								type="file"
								accept="image/jpeg,image/png,image/webp"
								aria-label="Unggah foto profil"
								className="sr-only"
								onChange={(e) => {
									void handleAvatarPick(e.target.files);
									e.target.value = "";
								}}
							/>
							<div className="flex flex-wrap items-center gap-2.5">
								<Button
									type="button"
									variant="outline"
									onClick={() => fileInputRef.current?.click()}
								>
									<Camera className="size-4" aria-hidden="true" />
									Pilih Foto Profil
								</Button>
								{previewAvatarUrl !== "/images/avatar-profile.svg" ? (
									<Button
										type="button"
										variant="ghost"
										onClick={() => {
											setAvatarDraft(null);
											setProfileNotice(null);
										}}
										className="text-red-text hover:bg-red-soft hover:text-red-text"
									>
										<Trash2 className="size-4" aria-hidden="true" />
										Hapus Foto
									</Button>
								) : null}
							</div>
							<p className="text-xs text-muted-foreground">
								{avatarDraft !== undefined
									? "Foto baru siap disimpan. Tekan Simpan Profil untuk menerapkan."
									: "Format JPG, PNG, atau WebP, maksimal 5 MB."}
							</p>
						</div>
					</div>

					{profileNotice ? (
						<div
							role="status"
							className="flex items-start gap-2.5 rounded-md border border-primary/30 bg-primary-soft px-3.5 py-3 text-xs font-semibold text-primary-hover"
						>
							<CheckCircle2
								className="mt-0.5 size-4 shrink-0"
								aria-hidden="true"
							/>
							<span>{profileNotice}</span>
						</div>
					) : null}

					{profileError ? (
						<div
							role="alert"
							className="flex items-start gap-2.5 rounded-md border border-secondary-red/40 bg-red-soft px-3.5 py-3 text-xs font-medium text-red-text"
						>
							<AlertCircle
								className="mt-0.5 size-4 shrink-0"
								aria-hidden="true"
							/>
							<span>{profileError}</span>
						</div>
					) : null}

					<form onSubmit={onSubmitProfile} noValidate className="space-y-5">
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<div className="space-y-1.5">
								<Label htmlFor={nameId}>Nama Lengkap</Label>
								<Input
									id={nameId}
									type="text"
									required
									aria-invalid={
										profileError !== null && !trimmedName ? true : undefined
									}
									placeholder="Nama lengkap Anda"
									{...profileForm.register("name")}
								/>
							</div>

							<div className="space-y-1.5">
								<Label htmlFor={emailId}>Alamat Email</Label>
								<Input
									id={emailId}
									type="email"
									required
									aria-invalid={
										profileError !== null && !EMAIL_PATTERN.test(trimmedEmail)
											? true
											: undefined
									}
									placeholder="nama@email.com"
									{...profileForm.register("email")}
								/>
							</div>
						</div>

						<div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
							<Button
								type="submit"
								className="w-full sm:w-auto"
								disabled={isSavingProfile}
							>
								<Save className="size-4" aria-hidden="true" />
								{isSavingProfile ? "Menyimpan..." : "Simpan Profil"}
							</Button>
							{hasProfileChanges ? (
								<Button
									type="button"
									variant="ghost"
									className="w-full sm:w-auto"
									onClick={handleResetProfile}
									disabled={isSavingProfile}
								>
									<RotateCcw className="size-4" aria-hidden="true" />
									Reset Perubahan
								</Button>
							) : null}
						</div>
					</form>

					<dl className="grid grid-cols-1 gap-4 border-t border-border pt-5 text-xs sm:grid-cols-2">
						<div className="space-y-1">
							<dt className="text-muted-foreground">Metode Masuk</dt>
							<dd className="text-sm font-semibold text-foreground">
								{providersLabel}
							</dd>
						</div>
						<div className="space-y-1">
							<dt className="text-muted-foreground">Bergabung Sejak</dt>
							<dd className="text-sm font-semibold text-foreground">
								{formatJoinedDate(currentUser.createdAt)}
							</dd>
						</div>
					</dl>
				</section>

				<section
					aria-labelledby="settings-password-heading"
					className="lg:col-span-5 space-y-4 self-start"
				>
					<div className="space-y-1">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<h2
								id="settings-password-heading"
								className="text-lg font-semibold text-foreground"
							>
								Kata Sandi &amp; Keamanan
							</h2>
							<span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
								<KeyRound
									className="size-3.5 text-primary"
									aria-hidden="true"
								/>
								{currentUser.hasPassword === false
									? "Login Google"
									: "Kata sandi aktif"}
							</span>
						</div>
						<p className="text-sm text-muted-foreground">
							{currentUser.hasPassword === false
								? "Atur kata sandi jika ingin masuk memakai email selain Google."
								: "Gunakan minimal 6 karakter yang berbeda dari kata sandi lama Anda."}
						</p>
					</div>

					{passwordNotice ? (
						<div
							role="status"
							className="flex items-start gap-2.5 rounded-md border border-primary/30 bg-primary-soft px-3.5 py-3 text-xs font-semibold text-primary-hover"
						>
							<CheckCircle2
								className="mt-0.5 size-4 shrink-0"
								aria-hidden="true"
							/>
							<span>{passwordNotice}</span>
						</div>
					) : null}

					{passwordError ? (
						<div
							role="alert"
							className="flex items-start gap-2.5 rounded-md border border-secondary-red/40 bg-red-soft px-3.5 py-3 text-xs font-medium text-red-text"
						>
							<AlertCircle
								className="mt-0.5 size-4 shrink-0"
								aria-hidden="true"
							/>
							<span>{passwordError}</span>
						</div>
					) : null}

					<form onSubmit={onSubmitPassword} noValidate className="space-y-4">
						{currentUser.hasPassword !== false ? (
							<div className="space-y-1.5">
								<Label htmlFor={currentPassId}>Kata Sandi Saat Ini</Label>
								<PasswordInput
									id={currentPassId}
									autoComplete="current-password"
									placeholder="Masukkan kata sandi saat ini"
									{...passwordForm.register("currentPassword")}
								/>
							</div>
						) : null}

						<div className="space-y-1.5">
							<Label htmlFor={newPassId}>Kata Sandi Baru</Label>
							<PasswordInput
								id={newPassId}
								autoComplete="new-password"
								placeholder="Minimal 6 karakter"
								{...passwordForm.register("newPassword")}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor={confirmPassId}>Konfirmasi Kata Sandi Baru</Label>
							<PasswordInput
								id={confirmPassId}
								autoComplete="new-password"
								placeholder="Ulangi kata sandi baru"
								{...passwordForm.register("confirmPassword")}
							/>
						</div>

						<div className="pt-1">
							<Button
								type="submit"
								variant="secondary"
								className="w-full sm:w-auto"
								disabled={isSavingPassword}
							>
								<KeyRound className="size-4" aria-hidden="true" />
								{isSavingPassword ? "Memproses..." : "Ubah Kata Sandi"}
							</Button>
						</div>
					</form>
				</section>
			</div>
		</div>
	);
}
