import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { getScrollBehavior } from "~/components/home/carousel-dots";
import { cn } from "~/lib/utils";

export function ScrollToTopButton() {
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		let rafId = 0;
		const syncVisibility = () => {
			rafId = 0;
			setVisible(window.scrollY > 420);
		};

		const handleScroll = () => {
			if (!rafId) {
				rafId = window.requestAnimationFrame(syncVisibility);
			}
		};

		syncVisibility();
		window.addEventListener("scroll", handleScroll, { passive: true });
		return () => {
			window.removeEventListener("scroll", handleScroll);
			if (rafId) window.cancelAnimationFrame(rafId);
		};
	}, []);

	const scrollToTop = () => {
		window.scrollTo({ top: 0, behavior: getScrollBehavior() });
		const mainEl = document.getElementById("main-content");
		if (mainEl) {
			mainEl.focus({ preventScroll: true });
		}
	};

	return (
		<button
			type="button"
			onClick={scrollToTop}
			aria-label="Kembali ke atas halaman"
			title="Kembali ke atas"
			tabIndex={visible ? 0 : -1}
			aria-hidden={!visible}
			className={cn(
				"fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 inline-flex size-11 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-md backdrop-blur-sm transition-[opacity,transform,border-color,background-color] duration-200 hover:border-primary hover:bg-primary-soft hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:right-6 lg:bottom-6",
				visible
					? "pointer-events-auto translate-y-0 opacity-100"
					: "pointer-events-none translate-y-3 opacity-0",
			)}
		>
			<ArrowUp className="size-5" aria-hidden="true" />
		</button>
	);
}
