import { AlertCircle, Camera, CheckCircle2, Save, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "~/components/ui/button";
import { Image } from "~/components/ui/image";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "~/components/ui/select";
import { ROLE_LABELS } from "~/data/nav-config";
import type { ApiAdminUserItem } from "~/lib/api-client";
import { getErrorMessage } from "~/lib/error-messages";
import { readImageFiles } from "~/lib/media-files";
import { uploadMedia } from "~/lib/media-upload";

interface AdminEditUserFormValues {
	name: string;
	email: string;
	role: "user" | "owner" | "admin";
	password: string;
	avatarUrlInput: string;
}

interface AdminEditUserFormProps {
	user: ApiAdminUserItem;
	onSave: (
		userId: string,
		updates: {
			name?: string;
			email?: string;
			password?: string;
			role?: "user" | "owner" | "admin";
			avatarUrl?: string | null;
		},
	) => Promise<ApiAdminUserItem>;
	onUpdated: (user: ApiAdminUserItem) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminEditUserForm({
	user,
	onSave,
	onUpdated,
}: AdminEditUserFormProps) {
	const [pendingAvatarDataUrl, setPendingAvatarDataUrl] = useState<
		string | null
	>(null);
	const [avatarRemoved, setAvatarRemoved] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

	const {
		control,
		register,
		reset,
		setValue,
		handleSubmit,
		formState: { isSubmitting },
	} = useForm<AdminEditUserFormValues>({
		defaultValues: {
			name: user.name,
			email: user.email,
			role: user.role,
			password: "",
			avatarUrlInput: user.avatarUrl ?? "",
		},
	});

	const avatarUrlInput = useWatch({ control, name: "avatarUrlInput" }) ?? "";

	const syncedUserKeyRef = useRef<string | null>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const nameId = useId();
	const emailId = useId();
	const roleId = useId();
	const passwordId = useId();
	const avatarUrlId = useId();

	const userSyncKey = `${user.id}|${user.name}|${user.email}|${user.role}|${user.avatarUrl ?? ""}`;
	useEffect(() => {
		if (syncedUserKeyRef.current === userSyncKey) return;
		syncedUserKeyRef.current = userSyncKey;
		reset({
			name: user.name,
			email: user.email,
			role: user.role,
			password: "",
			avatarUrlInput: user.avatarUrl ?? "",
		});
		setPendingAvatarDataUrl(null);
		setAvatarRemoved(false);
		setErrorMsg(null);
	}, [user, userSyncKey, reset]);

	const previewSrc = avatarRemoved
		? "/images/avatar-profile.svg"
		: pendingAvatarDataUrl ||
			avatarUrlInput.trim() ||
			"/images/avatar-profile.svg";

	const handleAvatarPick = async (files: FileList | null) => {
		if (!files || files.length === 0) return;
		const { urls, error } = await readImageFiles([files[0]]);
		if (error || urls.length === 0) {
			setErrorMsg(error ?? "Gagal membaca gambar avatar.");
			return;
		}
		setErrorMsg(null);
		setNoticeMsg(null);
		setPendingAvatarDataUrl(urls[0]);
		setAvatarRemoved(false);
	};

	const onSubmit = handleSubmit(async (values) => {
		setErrorMsg(null);
		setNoticeMsg(null);

		const cleanName = values.name.trim();
		const cleanEmail = values.email.trim().toLowerCase();
		if (cleanName.length < 2 || cleanName.length > 80) {
			setErrorMsg("Nama pengguna harus antara 2 hingga 80 karakter.");
			return;
		}
		if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > 120) {
			setErrorMsg("Masukkan alamat email yang valid (maks. 120 karakter).");
			return;
		}
		if (
			values.password &&
			(values.password.length < 6 || values.password.length > 128)
		) {
			setErrorMsg("Kata sandi baru minimal 6 karakter.");
			return;
		}

		try {
			const payload: {
				name?: string;
				email?: string;
				password?: string;
				role?: "user" | "owner" | "admin";
				avatarUrl?: string | null;
			} = {};

			if (cleanName !== user.name) payload.name = cleanName;
			if (cleanEmail !== user.email) payload.email = cleanEmail;
			if (values.role !== user.role) payload.role = values.role;
			if (values.password.length >= 6) payload.password = values.password;

			if (avatarRemoved) {
				if (user.avatarUrl !== null) payload.avatarUrl = null;
			} else if (pendingAvatarDataUrl) {
				const uploaded = await uploadMedia({
					dataUrl: pendingAvatarDataUrl,
					purpose: "place_photo",
				});
				if (uploaded.url.length > 500) {
					setErrorMsg("URL hasil unggah melebihi batas 500 karakter.");
					return;
				}
				payload.avatarUrl = uploaded.url;
			} else {
				const trimmedUrl = values.avatarUrlInput.trim();
				if (trimmedUrl.length > 500) {
					setErrorMsg("URL foto profil maksimal 500 karakter.");
					return;
				}
				const nextAvatar = trimmedUrl.length > 0 ? trimmedUrl : null;
				if (nextAvatar !== user.avatarUrl) {
					payload.avatarUrl = nextAvatar;
				}
			}

			if (Object.keys(payload).length === 0) {
				setNoticeMsg("Tidak ada perubahan yang perlu disimpan.");
				return;
			}

			const updated = await onSave(user.id, payload);
			onUpdated(updated);
			setValue("password", "");
			setPendingAvatarDataUrl(null);
			setAvatarRemoved(false);
			setNoticeMsg("Perubahan data pengguna berhasil disimpan.");
		} catch (err) {
			setErrorMsg(
				getErrorMessage(err, "Gagal menyimpan perubahan data pengguna."),
			);
		}
	});

	const clearNotice = () => setNoticeMsg(null);

	return (
		<section aria-labelledby="edit-user-heading" className="space-y-5">
			<h2
				id="edit-user-heading"
				className="text-lg font-semibold text-foreground"
			>
				Edit Data Pengguna
			</h2>

			<form onSubmit={onSubmit} noValidate className="space-y-4">
				{errorMsg ? (
					<div
						role="alert"
						className="flex items-start gap-2.5 rounded-md border border-secondary-red/40 bg-red-soft px-3.5 py-2.5 text-xs font-medium text-red-text"
					>
						<AlertCircle
							className="mt-0.5 size-4 shrink-0"
							aria-hidden="true"
						/>
						<span>{errorMsg}</span>
					</div>
				) : null}

				{noticeMsg ? (
					<output className="flex items-start gap-2.5 rounded-md border border-primary/30 bg-primary-soft px-3.5 py-2.5 text-xs font-medium text-primary-hover">
						<CheckCircle2
							className="mt-0.5 size-4 shrink-0"
							aria-hidden="true"
						/>
						<span>{noticeMsg}</span>
					</output>
				) : null}

				<div className="flex flex-wrap items-center gap-4 pt-1">
					<Image
						src={previewSrc}
						alt={`Avatar ${user.name}`}
						width={64}
						height={64}
						fallbackSrc="/images/avatar-profile.svg"
						className="size-16 shrink-0 rounded-full border border-border bg-muted object-cover"
					/>
					<div className="min-w-0 flex-1 space-y-2">
						<input
							ref={fileInputRef}
							type="file"
							accept="image/jpeg,image/png,image/webp"
							aria-label="Unggah foto avatar pengguna"
							className="sr-only"
							onChange={(e) => {
								void handleAvatarPick(e.target.files);
								e.target.value = "";
							}}
						/>
						<div className="flex flex-wrap items-center gap-2">
							<Button
								type="button"
								variant="outline"
								onClick={() => fileInputRef.current?.click()}
							>
								<Camera className="size-4" aria-hidden="true" />
								Unggah Foto
							</Button>
							{previewSrc !== "/images/avatar-profile.svg" ? (
								<Button
									type="button"
									variant="ghost"
									onClick={() => {
										setPendingAvatarDataUrl(null);
										setValue("avatarUrlInput", "");
										setAvatarRemoved(true);
										setNoticeMsg(null);
									}}
									className="text-red-text hover:bg-red-soft hover:text-red-text"
								>
									<Trash2 className="size-4" aria-hidden="true" />
									Hapus Foto
								</Button>
							) : null}
						</div>
						<p className="text-xs text-muted-foreground">
							{pendingAvatarDataUrl
								? "Foto baru siap diunggah saat Anda menekan Simpan."
								: "JPG, PNG, atau WebP (maks. 5 MB)."}
						</p>
					</div>
				</div>

				<div className="space-y-1.5">
					<Label htmlFor={avatarUrlId}>URL Foto Profil (opsional)</Label>
					<Controller
						control={control}
						name="avatarUrlInput"
						render={({ field }) => (
							<Input
								id={avatarUrlId}
								type="url"
								disabled={Boolean(pendingAvatarDataUrl)}
								placeholder={
									pendingAvatarDataUrl
										? "Menggunakan file yang dipilih di atas"
										: "https://..."
								}
								maxLength={500}
								value={pendingAvatarDataUrl ? "" : field.value}
								onBlur={field.onBlur}
								onChange={(e) => {
									setAvatarRemoved(false);
									setNoticeMsg(null);
									field.onChange(e.target.value);
								}}
							/>
						)}
					/>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div className="space-y-1.5">
						<Label htmlFor={nameId}>Nama Lengkap</Label>
						<Input
							id={nameId}
							type="text"
							required
							maxLength={80}
							{...register("name", { onChange: clearNotice })}
						/>
					</div>

					<div className="space-y-1.5">
						<Label htmlFor={emailId}>Alamat Email</Label>
						<Input
							id={emailId}
							type="email"
							required
							maxLength={120}
							{...register("email", { onChange: clearNotice })}
						/>
					</div>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div className="space-y-1.5">
						<Label htmlFor={roleId}>Peran Akun</Label>
						<Controller
							control={control}
							name="role"
							render={({ field }) => (
								<Select
									value={field.value}
									onValueChange={(val) => {
										setNoticeMsg(null);
										field.onChange(val as "user" | "owner" | "admin");
									}}
								>
									<SelectTrigger id={roleId}>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="user">{ROLE_LABELS.user}</SelectItem>
										<SelectItem value="owner">{ROLE_LABELS.owner}</SelectItem>
										<SelectItem value="admin">{ROLE_LABELS.admin}</SelectItem>
									</SelectContent>
								</Select>
							)}
						/>
					</div>

					<div className="space-y-1.5">
						<Label htmlFor={passwordId}>Kata Sandi Baru (opsional)</Label>
						<Input
							id={passwordId}
							type="password"
							autoComplete="new-password"
							placeholder="Kosongkan jika tidak diubah"
							maxLength={128}
							{...register("password", { onChange: clearNotice })}
						/>
						<p className="text-[11px] text-muted-foreground">
							{user.hasPassword
								? "Minimal 6 karakter bila ingin mengganti kata sandi."
								: "Akun belum memiliki kata sandi (login OAuth)."}
						</p>
					</div>
				</div>

				<div className="flex flex-wrap justify-end gap-2 pt-2">
					<Button
						type="submit"
						className="w-full sm:w-auto"
						disabled={isSubmitting}
					>
						<Save className="size-4" aria-hidden="true" />
						{isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
					</Button>
				</div>
			</form>
		</section>
	);
}
