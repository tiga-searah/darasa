import { Image as UnpicImage } from "@unpic/react";
import { type ComponentProps, useState } from "react";

export interface ImageProps
	extends Omit<ComponentProps<"img">, "src" | "width" | "height"> {
	src: string;
	alt: string;
	width: number;
	height: number;
	priority?: boolean;
	fallbackSrc?: string;
}

/**
 * Optimized image wrapper powered by `@unpic/react` with lazy/eager defaults
 * and declarative fallback handling when `src` fails to load.
 */
export function Image({
	src,
	alt,
	width,
	height,
	priority = false,
	fallbackSrc,
	loading,
	decoding,
	fetchPriority,
	onError,
	ref,
	...props
}: ImageProps) {
	const [failedSrc, setFailedSrc] = useState<string | null>(null);
	const resolvedSrc = fallbackSrc && failedSrc === src ? fallbackSrc : src;

	return (
		<UnpicImage
			ref={ref}
			src={resolvedSrc}
			alt={alt}
			width={width}
			height={height}
			loading={loading ?? (priority ? "eager" : "lazy")}
			decoding={decoding ?? (priority ? "sync" : "async")}
			fetchPriority={fetchPriority ?? (priority ? "high" : undefined)}
			onError={(event) => {
				if (fallbackSrc && failedSrc !== src) {
					setFailedSrc(src);
				}
				onError?.(event);
			}}
			{...props}
		/>
	);
}
