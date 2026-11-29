import "leaflet/dist/leaflet.css";
import { Crosshair, ExternalLink, MapPin, Search } from "lucide-react";
import {
	type KeyboardEvent,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";
import {
	BATANG_LAT_BOUNDS,
	BATANG_LNG_BOUNDS,
} from "~/components/contribute/add-place-validation";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import {
	BATANG_NOMINATIM_VIEWBOX,
	clampToBatangBounds,
	isWithinBatangBounds,
} from "~/lib/maps";
import { cn } from "~/lib/utils";

interface GoogleMapPickerProps {
	lat: number;
	lng: number;
	defaultTab?: "picker" | "gmaps";
	locationAction?: ReactNode;
	onPickLocation: (
		nextLat: number,
		nextLng: number,
		sourceNote?: string,
	) => void;
	onOutOfBounds?: (message: string) => void;
}

interface SearchCandidate {
	placeId: string;
	label: string;
	lat: number;
	lng: number;
}

type MapStyleMode = "street" | "satellite";

interface GoogleMapsGlobal {
	maps: {
		Map: new (
			el: HTMLElement,
			opts: {
				center: { lat: number; lng: number };
				zoom: number;
				minZoom?: number;
				mapTypeControl?: boolean;
				streetViewControl?: boolean;
				restriction?: {
					latLngBounds: {
						north: number;
						south: number;
						west: number;
						east: number;
					};
					strictBounds?: boolean;
				};
			},
		) => {
			setCenter: (pos: { lat: number; lng: number }) => void;
			panTo: (pos: { lat: number; lng: number }) => void;
			getZoom?: () => number;
			setZoom?: (zoom: number) => void;
			addListener: (
				eventName: string,
				handler: (e: {
					latLng?: { lat: () => number; lng: () => number };
				}) => void,
			) => void;
		};
		Marker: new (opts: {
			position: { lat: number; lng: number };
			map: unknown;
			draggable?: boolean;
			title?: string;
		}) => {
			setPosition: (pos: { lat: number; lng: number }) => void;
			addListener: (
				eventName: string,
				handler: (e: {
					latLng?: { lat: () => number; lng: () => number };
				}) => void,
			) => void;
		};
	};
}

declare global {
	interface Window {
		google?: GoogleMapsGlobal;
	}
}

let googleMapsScriptPromise: Promise<void> | null = null;

function loadGoogleMapsScript(apiKey: string): Promise<void> {
	if (typeof window === "undefined") return Promise.resolve();
	if (window.google?.maps) return Promise.resolve();
	if (googleMapsScriptPromise) return googleMapsScriptPromise;

	googleMapsScriptPromise = new Promise((resolve, reject) => {
		const script = document.createElement("script");
		script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
		script.async = true;
		script.defer = true;
		script.onload = () => resolve();
		script.onerror = () => reject(new Error("Gagal memuat Google Maps JS API"));
		document.head.appendChild(script);
	});

	return googleMapsScriptPromise;
}

const GOOGLE_MAPS_API_KEY =
	(import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ||
	"";

const OUT_OF_BATANG_MESSAGE =
	"Pin lokasi dibatasi hanya di wilayah Kabupaten Batang.";

function coordsMatch(
	a: { lat: number; lng: number } | null,
	bLat: number,
	bLng: number,
): boolean {
	if (!a) return false;
	return Math.abs(a.lat - bLat) < 1e-7 && Math.abs(a.lng - bLng) < 1e-7;
}

async function fetchNominatimCandidates(
	queryText: string,
): Promise<SearchCandidate[]> {
	const url = new URL("https://nominatim.openstreetmap.org/search");
	url.searchParams.set("format", "jsonv2");
	url.searchParams.set("countrycodes", "id");
	url.searchParams.set("accept-language", "id");
	url.searchParams.set("addressdetails", "1");
	url.searchParams.set("viewbox", BATANG_NOMINATIM_VIEWBOX);
	url.searchParams.set("bounded", "1");
	url.searchParams.set("limit", "6");
	url.searchParams.set("q", queryText);

	const res = await fetch(url.toString(), {
		headers: { Accept: "application/json" },
	});
	if (!res.ok) throw new Error("Gagal mencari lokasi");

	const data = (await res.json()) as Array<{
		place_id: number;
		display_name: string;
		lat: string;
		lon: string;
	}>;

	return data
		.map((item) => ({
			placeId: String(item.place_id),
			label: item.display_name,
			lat: Number(Number(item.lat).toFixed(6)),
			lng: Number(Number(item.lon).toFixed(6)),
		}))
		.filter((item) => isWithinBatangBounds(item.lat, item.lng));
}

async function searchBatangNominatim(
	query: string,
): Promise<SearchCandidate[]> {
	const primaryQuery = /\bbatang\b/i.test(query) ? query : `${query}, Batang`;
	const primary = await fetchNominatimCandidates(primaryQuery);
	if (primary.length > 0 || primaryQuery === query) {
		return primary.slice(0, 5);
	}

	const fallback = await fetchNominatimCandidates(query);
	return fallback.slice(0, 5);
}

export function GoogleMapPicker({
	lat,
	lng,
	defaultTab = "picker",
	locationAction,
	onPickLocation,
	onOutOfBounds,
}: GoogleMapPickerProps) {
	const mapContainerRef = useRef<HTMLDivElement>(null);
	const leafletMapRef = useRef<import("leaflet").Map | null>(null);
	const leafletMarkerRef = useRef<import("leaflet").Marker | null>(null);
	const leafletStreetLayerRef = useRef<import("leaflet").TileLayer | null>(
		null,
	);
	const leafletSatelliteLayerRef = useRef<import("leaflet").TileLayer | null>(
		null,
	);
	const googleMapRef = useRef<InstanceType<
		GoogleMapsGlobal["maps"]["Map"]
	> | null>(null);
	const googleMarkerRef = useRef<InstanceType<
		GoogleMapsGlobal["maps"]["Marker"]
	> | null>(null);
	const onPickRef = useRef(onPickLocation);
	onPickRef.current = onPickLocation;
	const onOutOfBoundsRef = useRef(onOutOfBounds);
	onOutOfBoundsRef.current = onOutOfBounds;

	const safeCoords = clampToBatangBounds(lat, lng);

	// Track coordinates emitted from inside the map so external updates can zoom cleanly
	const lastEmittedRef = useRef<{ lat: number; lng: number } | null>(null);
	const lastValidPosRef = useRef<{ lat: number; lng: number }>(safeCoords);
	const latestCoordsRef = useRef(safeCoords);
	latestCoordsRef.current = safeCoords;
	const mapStyleRef = useRef<MapStyleMode>("street");

	const [engineMode, setEngineMode] = useState<
		"google" | "leaflet" | "loading"
	>(GOOGLE_MAPS_API_KEY ? "loading" : "leaflet");
	const [activeTab, setActiveTab] = useState<"picker" | "gmaps">(defaultTab);
	const [mapStyle, setMapStyle] = useState<MapStyleMode>("street");
	mapStyleRef.current = mapStyle;
	const [searchQuery, setSearchQuery] = useState("");
	const [isSearching, setIsSearching] = useState(false);
	const [searchError, setSearchError] = useState<string | null>(null);
	const [searchResults, setSearchResults] = useState<SearchCandidate[]>([]);

	// Initialize either native Google Maps JS API (if key exists) or Leaflet click-to-pin map
	useEffect(() => {
		if (activeTab !== "picker") return;
		const container = mapContainerRef.current;
		if (!container) return;
		let cancelled = false;
		let resizeObserver: ResizeObserver | null = null;
		const initialCenter = latestCoordsRef.current;
		lastValidPosRef.current = initialCenter;

		const tryEmitCoords = (
			rawLat: number,
			rawLng: number,
			verb: string,
			onUpdateMarker: (pos: { lat: number; lng: number }) => void,
			sourceLabel: string,
		) => {
			if (!isWithinBatangBounds(rawLat, rawLng)) {
				onUpdateMarker(lastValidPosRef.current);
				onOutOfBoundsRef.current?.(OUT_OF_BATANG_MESSAGE);
				return;
			}
			const nextLat = Number(rawLat.toFixed(6));
			const nextLng = Number(rawLng.toFixed(6));
			const nextPos = { lat: nextLat, lng: nextLng };
			lastValidPosRef.current = nextPos;
			lastEmittedRef.current = nextPos;
			onUpdateMarker(nextPos);
			onPickRef.current(
				nextLat,
				nextLng,
				`${verb} ${sourceLabel} (${nextLat.toFixed(6)}, ${nextLng.toFixed(6)}).`,
			);
		};

		async function initGoogleMaps() {
			if (!GOOGLE_MAPS_API_KEY || !container) return false;
			try {
				await loadGoogleMapsScript(GOOGLE_MAPS_API_KEY);
				if (cancelled || !window.google?.maps) return false;

				const map = new window.google.maps.Map(container, {
					center: initialCenter,
					zoom: 17,
					minZoom: 11,
					mapTypeControl: true,
					streetViewControl: false,
					restriction: {
						latLngBounds: {
							north: BATANG_LAT_BOUNDS.max,
							south: BATANG_LAT_BOUNDS.min,
							west: BATANG_LNG_BOUNDS.min,
							east: BATANG_LNG_BOUNDS.max,
						},
						strictBounds: true,
					},
				});
				const marker = new window.google.maps.Marker({
					position: initialCenter,
					map,
					draggable: true,
					title: "Titik lokasi kuliner",
				});

				map.addListener("click", (e) => {
					if (!e.latLng) return;
					tryEmitCoords(
						e.latLng.lat(),
						e.latLng.lng(),
						"Pin ditandai",
						(pos) => marker.setPosition(pos),
						"di Google Maps",
					);
				});

				marker.addListener("dragend", (e) => {
					if (!e.latLng) return;
					tryEmitCoords(
						e.latLng.lat(),
						e.latLng.lng(),
						"Pin digeser",
						(pos) => marker.setPosition(pos),
						"di Google Maps",
					);
				});

				googleMapRef.current = map;
				googleMarkerRef.current = marker;
				setEngineMode("google");
				return true;
			} catch {
				return false;
			}
		}

		async function initLeaflet() {
			if (!container) return;
			const L = (await import("leaflet")).default;
			if (cancelled) return;

			const batangBounds = L.latLngBounds(
				[BATANG_LAT_BOUNDS.min, BATANG_LNG_BOUNDS.min],
				[BATANG_LAT_BOUNDS.max, BATANG_LNG_BOUNDS.max],
			);

			const map = L.map(container, {
				center: [initialCenter.lat, initialCenter.lng],
				zoom: 16,
				minZoom: 11,
				maxZoom: 20,
				maxBounds: batangBounds,
				maxBoundsViscosity: 1.0,
				zoomControl: true,
			});

			const streetLayer = L.tileLayer(
				"https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
				{
					attribution: "&copy; OpenStreetMap contributors",
					maxNativeZoom: 19,
					maxZoom: 20,
				},
			);

			const satelliteLayer = L.tileLayer(
				"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
				{
					attribution: "Tiles &copy; Esri",
					maxNativeZoom: 18,
					maxZoom: 20,
				},
			);

			if (mapStyleRef.current === "satellite") {
				satelliteLayer.addTo(map);
			} else {
				streetLayer.addTo(map);
			}

			// Visual reference border of Kabupaten Batang picking zone
			L.rectangle(batangBounds, {
				color: "#16865B",
				weight: 1.5,
				opacity: 0.45,
				dashArray: "6 6",
				fill: false,
				interactive: false,
			}).addTo(map);

			// Pointed teardrop pin whose bottom tip aligns strictly to [17, 41]
			const pinIcon = L.divIcon({
				className: "darasa-custom-pin",
				html: `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="42" viewBox="0 0 34 42" style="display:block;overflow:visible;filter:drop-shadow(0 4px 8px rgba(17,21,19,0.32));"><path d="M17 1C8.716 1 2 7.716 2 16c0 10.65 13.02 22.85 14.37 24.09a.94.94 0 0 0 1.26 0C18.98 38.85 32 26.65 32 16 32 7.716 25.284 1 17 1Z" fill="#16865B" stroke="#FFFFFF" stroke-width="2.5"/><circle cx="17" cy="16" r="5" fill="#FFFFFF"/></svg>`,
				iconSize: [34, 42],
				iconAnchor: [17, 41],
			});

			const marker = L.marker([initialCenter.lat, initialCenter.lng], {
				draggable: true,
				icon: pinIcon,
			}).addTo(map);

			map.on("click", (e) => {
				tryEmitCoords(
					e.latlng.lat,
					e.latlng.lng,
					"Pin lokasi ditandai",
					(pos) => marker.setLatLng([pos.lat, pos.lng]),
					"di peta",
				);
			});

			marker.on("dragend", () => {
				const pos = marker.getLatLng();
				tryEmitCoords(
					pos.lat,
					pos.lng,
					"Pin lokasi digeser",
					(validPos) => marker.setLatLng([validPos.lat, validPos.lng]),
					"di peta",
				);
			});

			map.whenReady(() => {
				map.invalidateSize();
			});

			if (typeof ResizeObserver !== "undefined") {
				resizeObserver = new ResizeObserver(() => {
					map.invalidateSize();
				});
				resizeObserver.observe(container);
			}

			leafletMapRef.current = map;
			leafletMarkerRef.current = marker;
			leafletStreetLayerRef.current = streetLayer;
			leafletSatelliteLayerRef.current = satelliteLayer;
			setEngineMode("leaflet");
		}

		async function setup() {
			const usedGoogle = GOOGLE_MAPS_API_KEY ? await initGoogleMaps() : false;
			if (!usedGoogle && !cancelled) {
				await initLeaflet();
			}
		}

		setup();

		return () => {
			cancelled = true;
			resizeObserver?.disconnect();
			leafletStreetLayerRef.current = null;
			leafletSatelliteLayerRef.current = null;
			if (leafletMapRef.current) {
				leafletMapRef.current.remove();
				leafletMapRef.current = null;
				leafletMarkerRef.current = null;
			}
			googleMapRef.current = null;
			googleMarkerRef.current = null;
		};
	}, [activeTab]);

	// Switch Leaflet tile layer between street map and satellite imagery
	useEffect(() => {
		const map = leafletMapRef.current;
		const street = leafletStreetLayerRef.current;
		const satellite = leafletSatelliteLayerRef.current;
		if (!map || !street || !satellite) return;

		if (mapStyle === "satellite") {
			if (map.hasLayer(street)) map.removeLayer(street);
			if (!map.hasLayer(satellite)) satellite.addTo(map);
		} else {
			if (map.hasLayer(satellite)) map.removeLayer(satellite);
			if (!map.hasLayer(street)) street.addTo(map);
		}
	}, [mapStyle]);

	// Sync external coordinate updates (GPS, Google Maps link, address search, district change)
	useEffect(() => {
		if (!isWithinBatangBounds(lat, lng)) return;
		lastValidPosRef.current = { lat, lng };

		if (coordsMatch(lastEmittedRef.current, lat, lng)) {
			lastEmittedRef.current = null;
			return;
		}

		if (googleMapRef.current && googleMarkerRef.current) {
			const pos = { lat, lng };
			googleMarkerRef.current.setPosition(pos);
			googleMapRef.current.panTo(pos);
			const currentZoom = googleMapRef.current.getZoom?.() ?? 15;
			if (currentZoom < 17) {
				googleMapRef.current.setZoom?.(17);
			}
		}

		if (leafletMapRef.current && leafletMarkerRef.current) {
			leafletMarkerRef.current.setLatLng([lat, lng]);
			const targetZoom = Math.max(leafletMapRef.current.getZoom(), 17);
			leafletMapRef.current.setView([lat, lng], targetZoom, { animate: true });
		}
	}, [lat, lng]);

	// Trigger resize when returning to picker tab
	useEffect(() => {
		if (activeTab === "picker" && leafletMapRef.current) {
			window.setTimeout(() => {
				leafletMapRef.current?.invalidateSize();
			}, 60);
		}
	}, [activeTab]);

	const handleSearchLocation = async () => {
		const q = searchQuery.trim();
		if (q.length < 3) {
			setSearchError("Masukkan minimal 3 huruf nama jalan, desa, atau tempat.");
			return;
		}

		setIsSearching(true);
		setSearchError(null);
		try {
			const candidates = await searchBatangNominatim(q);
			setSearchResults(candidates);
			if (candidates.length === 0) {
				setSearchError(
					`Lokasi "${q}" tidak ditemukan di Kabupaten Batang. Coba nama jalan/kecamatan lain atau geser pin langsung.`,
				);
			}
		} catch {
			setSearchResults([]);
			setSearchError(
				"Pencarian alamat sedang tidak dapat diakses. Klik langsung di peta atau tempel tautan Google Maps.",
			);
		} finally {
			setIsSearching(false);
		}
	};

	const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter") {
			e.preventDefault();
			void handleSearchLocation();
		}
	};

	const selectSearchCandidate = (candidate: SearchCandidate) => {
		setSearchResults([]);
		setSearchError(null);
		onPickLocation(
			candidate.lat,
			candidate.lng,
			`Peta diarahkan ke "${candidate.label.split(",")[0]}". Geser pin tepat ke bangunan usaha.`,
		);
	};

	const handleRecenterPin = () => {
		const target = isWithinBatangBounds(lat, lng) ? { lat, lng } : safeCoords;
		if (leafletMapRef.current) {
			const zoom = Math.max(leafletMapRef.current.getZoom(), 17);
			leafletMapRef.current.setView([target.lat, target.lng], zoom, {
				animate: true,
			});
		}
		if (googleMapRef.current) {
			googleMapRef.current.panTo(target);
			const zoom = googleMapRef.current.getZoom?.() ?? 15;
			if (zoom < 17) googleMapRef.current.setZoom?.(17);
		}
	};

	const latLabel = safeCoords.lat.toFixed(6);
	const lngLabel = safeCoords.lng.toFixed(6);
	const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`${latLabel},${lngLabel}`)}&z=17&output=embed`;
	const externalUrl = `https://www.google.com/maps/search/?api=1&query=${latLabel},${lngLabel}`;

	return (
		<div className="@container space-y-3">
			<Tabs
				value={activeTab}
				onValueChange={(val) => setActiveTab(val as "picker" | "gmaps")}
				className="gap-3"
			>
				<div className="flex flex-col gap-2 @[560px]:flex-row @[560px]:items-center @[560px]:justify-between">
					<TabsList className="grid w-full grid-cols-2 gap-1.5 border-b-0 pb-0 @[560px]:inline-flex @[560px]:w-auto">
						<TabsTrigger
							value="picker"
							className="min-h-10 w-full px-2.5 text-xs @[560px]:w-auto @[560px]:px-3"
						>
							<Crosshair className="size-3.5 shrink-0" aria-hidden="true" />
							<span className="truncate">Tandai Pin di Peta</span>
						</TabsTrigger>
						<TabsTrigger
							value="gmaps"
							className="min-h-10 w-full px-2.5 text-xs @[560px]:w-auto @[560px]:px-3"
						>
							<MapPin className="size-3.5 shrink-0" aria-hidden="true" />
							<span className="truncate">Pratinjau Google Maps</span>
						</TabsTrigger>
					</TabsList>

					<div
						className={cn(
							"grid gap-2 @[560px]:flex @[560px]:items-center",
							locationAction ? "grid-cols-2" : "grid-cols-1",
						)}
					>
						{locationAction}
						<Button
							asChild
							variant="outline"
							size="sm"
							className="min-h-10 w-full px-3 text-xs @[560px]:w-auto"
						>
							<a href={externalUrl} target="_blank" rel="noopener noreferrer">
								<span className="truncate">Buka di Google Maps</span>
								<ExternalLink
									className="size-3.5 shrink-0"
									aria-hidden="true"
								/>
							</a>
						</Button>
					</div>
				</div>

				<TabsContent value="picker" className="mt-0 space-y-2.5">
					<div className="space-y-1.5">
						<div className="flex items-stretch gap-2">
							<div className="relative min-w-0 flex-1">
								<Search
									className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
									aria-hidden="true"
								/>
								<Input
									type="search"
									value={searchQuery}
									onChange={(e) => {
										setSearchQuery(e.target.value);
										if (searchError) setSearchError(null);
									}}
									onKeyDown={handleSearchKeyDown}
									aria-label="Cari jalan, desa, atau patokan di Kabupaten Batang"
									placeholder="Cari jalan, pasar, atau patokan di Batang..."
									className="pl-9"
								/>
							</div>
							<Button
								type="button"
								variant="secondary"
								loading={isSearching}
								onClick={() => void handleSearchLocation()}
								className="shrink-0 px-3.5"
							>
								Cari
							</Button>
						</div>

						{searchError ? (
							<p role="alert" className="text-xs font-medium text-red-text">
								{searchError}
							</p>
						) : null}

						{searchResults.length > 0 ? (
							<ul
								aria-label="Hasil pencarian lokasi peta"
								className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card"
							>
								{searchResults.map((item) => (
									<li key={item.placeId}>
										<button
											type="button"
											onClick={() => selectSearchCandidate(item)}
											className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-foreground transition-colors hover:bg-primary-soft/60"
										>
											<MapPin
												className="mt-0.5 size-3.5 shrink-0 text-primary"
												aria-hidden="true"
											/>
											<span className="line-clamp-2">{item.label}</span>
										</button>
									</li>
								))}
							</ul>
						) : null}
					</div>

					<div className="relative isolate z-0 h-64 sm:h-80 w-full overflow-hidden rounded-lg border border-border bg-card">
						<div ref={mapContainerRef} className="h-full w-full" />

						{engineMode === "leaflet" ? (
							<div className="pointer-events-auto absolute right-2.5 top-2.5 z-[450] flex items-center gap-1.5">
								<fieldset
									aria-label="Pilih tampilan peta"
									className="m-0 inline-flex overflow-hidden rounded-md border border-border bg-card/95 p-0.5 shadow-xs backdrop-blur-xs"
								>
									<button
										type="button"
										aria-pressed={mapStyle === "street"}
										onClick={() => setMapStyle("street")}
										className={cn(
											"min-h-7 rounded-[4px] px-2 text-[11px] font-semibold transition-colors",
											mapStyle === "street"
												? "bg-primary text-primary-foreground"
												: "text-foreground hover:bg-muted",
										)}
									>
										Peta
									</button>
									<button
										type="button"
										aria-pressed={mapStyle === "satellite"}
										onClick={() => setMapStyle("satellite")}
										className={cn(
											"min-h-7 rounded-[4px] px-2 text-[11px] font-semibold transition-colors",
											mapStyle === "satellite"
												? "bg-primary text-primary-foreground"
												: "text-foreground hover:bg-muted",
										)}
									>
										Satelit
									</button>
								</fieldset>

								<button
									type="button"
									onClick={handleRecenterPin}
									title="Pusatkan peta ke pin lokasi"
									aria-label="Pusatkan peta ke pin lokasi"
									className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-card/95 px-2 text-[11px] font-semibold text-foreground shadow-xs backdrop-blur-xs transition-colors hover:bg-muted"
								>
									<Crosshair
										className="size-3.5 text-primary"
										aria-hidden="true"
									/>
									<span className="hidden @[380px]:inline">Pusatkan</span>
								</button>
							</div>
						) : null}
					</div>

					<p className="text-xs leading-relaxed text-muted-foreground">
						{engineMode === "google"
							? "Pin dibatasi di wilayah Kabupaten Batang. Perbesar peta lalu klik atau geser pin ke bangunan usaha."
							: "Pin dibatasi di wilayah Kabupaten Batang. Perbesar peta atau pilih Satelit, lalu klik atau geser ujung lancip pin tepat di bangunan usaha."}
					</p>
				</TabsContent>

				<TabsContent value="gmaps" className="mt-0 space-y-2">
					<div className="h-64 sm:h-80 w-full overflow-hidden rounded-lg border border-border bg-card">
						<iframe
							title="Pratinjau pin lokasi pada Google Maps"
							src={embedUrl}
							width={640}
							height={320}
							loading="lazy"
							referrerPolicy="no-referrer-when-downgrade"
							className="h-full w-full border-0"
						/>
					</div>
					<p className="text-xs text-muted-foreground">
						Pratinjau tampilan Google Maps untuk koordinat yang sudah Anda
						tandai (
						<span className="tabular-nums font-medium text-foreground">
							{latLabel}, {lngLabel}
						</span>
						).
					</p>
				</TabsContent>
			</Tabs>
		</div>
	);
}
