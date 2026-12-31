"use client";

import { Canvas } from "@react-three/fiber";
import { Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import GlobeEarth from "./globe-earth";
import GlobeBar from "./globe-bar";
import { GlobeStage, StartScreen, useStarted } from "./start-screen";
import { WhatsNew, useWhatsNew } from "./whats-new";
import type { GlobeCircuit } from "./globe-marker";
import { useAppPref } from "@/components/app-pref-provider";
import { BrandButton, BrandMark, GithubMark, REPO_URL } from "@/components/brand";
import { MenuRow } from "@/components/panel-fields";
import SettingsMenu from "@/components/settings-menu";
import { globeLookFor, useGlobeLook } from "@/lib/globe-look";
import { continentCentroid, type Continent } from "@/lib/circuit-meta";

const DEFAULT_CAMERA_CONTINENT: Continent = "europe";
/** The light theme's backdrop: a pale sky that brightens behind the globe. */
const LIGHT_SKY = "radial-gradient(ellipse at 50% 45%, #ffffff 0%, #eef3f8 45%, #dde6ef 100%)";

interface CircuitsIndex {
	schemaVersion: number;
	circuits: GlobeCircuit[];
}

function openCircuitSearch(circuit: GlobeCircuit) {
	const params = new URLSearchParams();
	params.set("track", circuit.id);
	params.set("width", "7");
	params.set("elevation", "1");
	params.set("sectors", "0");
	params.set("realwidth", "0");
	if (circuit.hasEnvironment) {
		params.set("environment", "1");
		params.set("terrain", "1");
	}
	return `?${params.toString()}`;
}

export default function GlobeLanding() {
	const { resolvedTheme, t } = useAppPref();
	const [started, start] = useStarted();
	const look = globeLookFor(useGlobeLook((s) => s.choice), resolvedTheme);
	const loadLook = useGlobeLook((s) => s.load);
	useEffect(loadLook, [loadLook]);
	const whatsNew = useWhatsNew();
	const [circuits, setCircuits] = useState<GlobeCircuit[]>([]);
	const [loading, setLoading] = useState(true);
	const [earthReady, setEarthReady] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [selectedCircuit, setSelectedCircuit] = useState<GlobeCircuit | null>(
		null,
	);
	const [hoveredCircuit, setHoveredCircuit] = useState<GlobeCircuit | null>(
		null,
	);
	const [barTopPx, setBarTopPx] = useState(0);

	useEffect(() => {
		let cancelled = false;
		fetch("/circuits-index.json")
			.then((response) => {
				if (!response.ok) {
					throw new Error(`Failed to load circuit index: ${response.status}`);
				}
				return response.json() as Promise<CircuitsIndex>;
			})
			.then((index) => {
				if (cancelled) return;
				setCircuits(index.circuits);
			})
			.catch((reason) => {
				if (!cancelled) setError(String(reason));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, []);

	const focusRegion = useMemo(
		() => continentCentroid(circuits, DEFAULT_CAMERA_CONTINENT),
		[circuits],
	);
	// The start screen stands in for the loader until Start is pressed.
	const showLoading = started === true && (loading || !earthReady);

	const handleSelectCircuit = useCallback((circuit: GlobeCircuit | null) => {
		setSelectedCircuit(circuit);
		if (circuit) setHoveredCircuit(null);
	}, []);

	const handleOpenCircuit = useCallback((circuit: GlobeCircuit, isRace: boolean) => {
		window.location.href = `${openCircuitSearch(circuit)}${isRace ? "&race=1" : ""}`;
	}, []);

	return (
		<main className="relative h-dvh w-screen overflow-hidden bg-background text-foreground">
			<Canvas
				camera={{ position: [0, 0.6, 4.9], fov: 42 }}
				dpr={[1, 2]}
				frameloop="demand"
				gl={{ antialias: true, alpha: true }}
				style={resolvedTheme === "light" ? { background: LIGHT_SKY } : undefined}
				onPointerMissed={() => {
					setSelectedCircuit(null);
					setHoveredCircuit(null);
				}}
			>
				<GlobeEarth
					circuits={circuits}
					selectedCircuit={selectedCircuit}
					hoveredCircuit={hoveredCircuit}
					focusCircuit={selectedCircuit}
					focusRegion={focusRegion}
					cardTopPx={selectedCircuit ? barTopPx : 0}
					theme={resolvedTheme}
					look={look}
					onHoverCircuit={setHoveredCircuit}
					onSelectCircuit={handleSelectCircuit}
					onClearHover={() => setHoveredCircuit(null)}
					onEarthReady={() => setEarthReady(true)}
				/>
				<GlobeStage started={started} />
			</Canvas>

			<StartScreen
				started={started}
				circuitCount={circuits.length}
				onStart={start}
				whatsNewUnseen={whatsNew.unseen}
				onWhatsNew={whatsNew.show}
			/>
			<WhatsNew open={whatsNew.open} onClose={whatsNew.close} />

			{/* The chrome waits for Start: before it the screen is the title and the globe. */}
			<div className={`transition-opacity duration-700 ${started ? "opacity-100" : "pointer-events-none opacity-0"}`} inert={!started}>
				<div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-[calc(1rem+env(safe-area-inset-left))] pt-[calc(1rem+env(safe-area-inset-top))] *:pointer-events-auto md:px-7 md:pt-6">
					<BrandButton onClick={() => setSelectedCircuit(null)} />
					<SettingsMenu className="dark size-11 bg-[#111113] text-foreground hover:bg-[#1d1d20]">
						{(close) => (
							<>
								<MenuRow
									icon={<Sparkles />}
									label={t.whatsNewButton}
									onClick={() => {
										close();
										whatsNew.show();
									}}
								/>
								<MenuRow icon={<GithubMark />} label="GitHub" onClick={() => window.open(REPO_URL, "_blank", "noopener")} />
							</>
						)}
					</SettingsMenu>
				</div>
				<GlobeBar
					circuits={circuits}
					selected={selectedCircuit}
					onSelect={handleSelectCircuit}
					onOpen={handleOpenCircuit}
					onTop={setBarTopPx}
				/>
			</div>

			{showLoading && (
				<div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-background/80 backdrop-blur-sm">
					<BrandMark className="h-12 w-12 animate-pulse rounded-[12px] outline outline-1 -outline-offset-1 outline-border" />
					<div className="text-[13px] text-muted-foreground">
						{loading ? t.loadingCircuits : t.loadingGlobe}
					</div>
				</div>
			)}
			{error && (
				<div className="absolute left-3 right-3 top-[73px] z-30 rounded-[10px] border border-destructive/40 bg-background px-3 py-2 text-sm text-destructive md:left-auto md:right-4">
					{error}
				</div>
			)}
		</main>
	);
}
