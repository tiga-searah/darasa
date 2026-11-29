import { useRef } from "react";
import { cn } from "~/lib/utils";

export function getScrollBehavior(): ScrollBehavior {
	if (
		typeof window !== "undefined" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches
	) {
		return "auto";
	}
	return "smooth";
}

interface CarouselDotsProps {
	count: number;
	activeIndex: number;
	labelPrefix: string;
	tone?: "default" | "light";
	onSelect: (index: number) => void;
}

export function CarouselDots({
	count,
	activeIndex,
	labelPrefix,
	tone = "default",
	onSelect,
}: CarouselDotsProps) {
	const tablistRef = useRef<HTMLDivElement>(null);
	if (count <= 1) return null;
	const indices = Array.from({ length: count }, (_, idx) => idx);
	const isLightTone = tone === "light";

	const selectAndFocus = (nextIdx: number) => {
		onSelect(nextIdx);
		const buttons =
			tablistRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
		buttons?.[nextIdx]?.focus();
	};

	return (
		<div
			ref={tablistRef}
			role="tablist"
			aria-label={`Pilih ${labelPrefix.toLowerCase()}`}
			className="flex items-center justify-center gap-0.5 pt-1"
		>
			{indices.map((idx) => {
				const distance = Math.abs(idx - activeIndex);
				const isActive = distance === 0;
				const dotSizeClass = isActive
					? cn("size-3", isLightTone ? "bg-[#52d69f]" : "bg-primary")
					: distance === 1
						? cn(
								"size-2",
								isLightTone
									? "bg-white/50 group-hover:bg-white/80"
									: "bg-muted-foreground/50 group-hover:bg-foreground/70",
							)
						: cn(
								"size-1.5",
								isLightTone
									? "bg-white/30 group-hover:bg-white/65"
									: "bg-muted-foreground/30 group-hover:bg-foreground/60",
							);

				return (
					<button
						key={`${labelPrefix}-dot-${idx + 1}`}
						type="button"
						role="tab"
						aria-selected={isActive}
						tabIndex={isActive ? 0 : -1}
						onClick={() => onSelect(idx)}
						onKeyDown={(event) => {
							if (event.key === "ArrowLeft") {
								event.preventDefault();
								selectAndFocus(idx === 0 ? count - 1 : idx - 1);
							} else if (event.key === "ArrowRight") {
								event.preventDefault();
								selectAndFocus(idx === count - 1 ? 0 : idx + 1);
							} else if (event.key === "Home") {
								event.preventDefault();
								selectAndFocus(0);
							} else if (event.key === "End") {
								event.preventDefault();
								selectAndFocus(count - 1);
							}
						}}
						aria-label={`${labelPrefix} ${idx + 1} dari ${count}`}
						className="group inline-flex h-11 min-w-7 items-center justify-center rounded-[6px] px-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
					>
						<span
							aria-hidden="true"
							className={cn(
								"block rounded-full transition-all duration-200",
								dotSizeClass,
							)}
						/>
					</button>
				);
			})}
		</div>
	);
}
