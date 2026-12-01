import { Eye, EyeOff, UserPlus } from "lucide-react";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useDarasa } from "~/context/darasa-store";
import { AuthSplitShell } from "~/features/auth/components/auth-split-shell";
import { GoogleAuthButton } from "~/features/auth/components/google-auth-button";
import type { Route } from "./+types/register";

export function meta(_args: Route.MetaArgs) {
	return [
		{ title: "Daftar Akun | Darasa" },
		{
			name: "description",
			content:
				"Buat akun Darasa untuk berkontribusi menambahkan tempat makan dan ulasan di Batang.",
		},
	];
}

interface RegisterFormValues {
	name: string;
	email: string;
	password: string;
}

export default function RegisterPage() {
	const { registerAccount } = useDarasa();
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const redirectTo = searchParams.get("redirect") || "/";

	const [showPassword, setShowPassword] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	const {
		register,
		handleSubmit,
		formState: { isSubmitting },
	} = useForm<RegisterFormValues>({
		defaultValues: { name: "", email: "", password: "" },
	});

	const nameId = useId();
	const emailId = useId();
	const passwordId = useId();
	const errorId = useId();

	const onSubmit = handleSubmit(async ({ name, email, password }) => {
		const res = await registerAccount(name, email, password);
		if (!res.ok) {
			setErrorMsg(res.error);
			return;
		}
		setErrorMsg(null);
		navigate(redirectTo);
	});

	const clearFormError = () => {
		if (errorMsg) setErrorMsg(null);
	};

	return (
		<AuthSplitShell
			title="Daftar Akun"
			subtitle="Bergabung dengan komunitas kuliner Batang"
			imageSrc="/images/auth-register.jpg"
			fallbackImageSrc="/images/kopi-bandar-1.jpg"
			imageAlt="Ilustrasi isometrik Pantai Sigandu, Kebun Teh Pagilaran, dan kuliner khas Kabupaten Batang"
			imagePosition="right"
		>
			{errorMsg ? (
				<div
					id={errorId}
					role="alert"
					className="rounded-md border border-secondary-red/40 bg-red-soft px-4 py-3 text-sm font-medium text-red-text"
				>
					{errorMsg}
				</div>
			) : null}

			<form onSubmit={onSubmit} noValidate className="space-y-4">
				<div className="space-y-1.5">
					<Label htmlFor={nameId} className="sr-only">
						Nama lengkap
					</Label>
					<Input
						id={nameId}
						type="text"
						autoComplete="name"
						required
						aria-invalid={Boolean(errorMsg)}
						placeholder="Nama lengkap"
						{...register("name", { onChange: clearFormError })}
					/>
				</div>

				<div className="space-y-1.5">
					<Label htmlFor={emailId} className="sr-only">
						Alamat email
					</Label>
					<Input
						id={emailId}
						type="email"
						autoComplete="email"
						autoCorrect="off"
						autoCapitalize="none"
						spellCheck={false}
						required
						aria-invalid={Boolean(errorMsg)}
						placeholder="Alamat email"
						{...register("email", { onChange: clearFormError })}
					/>
				</div>

				<div className="space-y-1.5">
					<Label htmlFor={passwordId} className="sr-only">
						Kata sandi
					</Label>
					<div className="relative">
						<Input
							id={passwordId}
							type={showPassword ? "text" : "password"}
							autoComplete="new-password"
							minLength={6}
							required
							aria-invalid={Boolean(errorMsg)}
							placeholder="Kata sandi (min. 6 karakter)"
							className="pr-12"
							{...register("password", { onChange: clearFormError })}
						/>
						<button
							type="button"
							onClick={() => setShowPassword((prev) => !prev)}
							aria-pressed={showPassword}
							aria-label={
								showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
							}
							className="absolute inset-y-1 right-1 inline-flex w-10 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-background hover:text-foreground"
						>
							{showPassword ? (
								<EyeOff className="size-4" aria-hidden="true" />
							) : (
								<Eye className="size-4" aria-hidden="true" />
							)}
						</button>
					</div>
				</div>

				<Button
					type="submit"
					size="lg"
					className="w-full"
					disabled={isSubmitting}
				>
					<UserPlus className="size-4" aria-hidden="true" />
					{isSubmitting ? "Mendaftar..." : "Daftar"}
				</Button>
			</form>

			<div className="space-y-3">
				<div className="relative flex items-center justify-center">
					<span className="h-px flex-1 bg-border" aria-hidden="true" />
					<span className="px-3 text-xs text-muted-foreground">
						Atau daftar dengan
					</span>
					<span className="h-px flex-1 bg-border" aria-hidden="true" />
				</div>

				<GoogleAuthButton redirectTo={redirectTo} mode="register" />
			</div>

			<p className="text-center text-sm text-muted-foreground">
				Sudah punya akun?{" "}
				<Link
					to={
						redirectTo !== "/"
							? `/login?redirect=${encodeURIComponent(redirectTo)}`
							: "/login"
					}
					className="font-semibold text-primary hover:underline"
				>
					Masuk di sini
				</Link>
			</p>
		</AuthSplitShell>
	);
}
