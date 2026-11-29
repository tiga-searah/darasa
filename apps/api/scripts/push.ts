type UnresolvedItem =
	| { type: "rename_or_create"; kind: string; entity: string[] }
	| {
			type: "confirm_data_loss";
			kind: string;
			entity: string[];
			reason?: string;
	  };

type PushEnvelope =
	| { status: "ok" | "no_changes"; dialect: string }
	| { status: "missing_hints"; unresolved: UnresolvedItem[] }
	| { status: "error"; error: unknown };

const hints: Array<{ type: "create"; kind: string; entity: string[] }> = [];

for (let attempt = 0; attempt < 5; attempt++) {
	const args = ["bunx", "--bun", "drizzle-kit", "push", "--output", "json"];
	if (hints.length > 0) args.push("--hints", JSON.stringify(hints));

	const proc = Bun.spawn(args, { stdout: "pipe", stderr: "pipe" });
	const [stdout, stderr, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);

	const line = stdout.trim().split("\n").at(-1) ?? "";
	let res: PushEnvelope;
	try {
		res = JSON.parse(line) as PushEnvelope;
	} catch {
		console.error(stdout || stderr || `drizzle-kit exited ${code}`);
		process.exit(code || 1);
	}

	if (res.status === "ok" || res.status === "no_changes") {
		console.log(JSON.stringify(res));
		process.exit(0);
	}

	if (res.status !== "missing_hints") {
		console.error(JSON.stringify(res));
		process.exit(code || 1);
	}

	const unsafe = res.unresolved.filter((u) => u.type !== "rename_or_create");
	if (unsafe.length > 0) {
		console.error(
			"Refusing to auto-approve destructive changes:",
			JSON.stringify(unsafe),
		);
		process.exit(2);
	}

	for (const item of res.unresolved) {
		hints.push({ type: "create", kind: item.kind, entity: item.entity });
	}
}

console.error("Too many missing_hints iterations");
process.exit(2);

export {};
