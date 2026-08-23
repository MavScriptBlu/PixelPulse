/** @format */

import { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

// Backend gives up on scraping after 45s (see backend/scraper.py). Give the
// browser a bit of headroom on top of that before it stops waiting itself.
const CLIENT_TIMEOUT_MS = 60_000;

const LOADING_STAGES = [
	{ afterMs: 0, text: "Scraping Twitch chat logs..." },
	{ afterMs: 8_000, text: "Still scraping... long VODs take a bit longer" },
	{ afterMs: 20_000, text: "Handing chat off to Gemini..." },
	{ afterMs: 35_000, text: "Almost there — finding the hype moments..." },
];

// MavScript brand palette: dark gray, seafoam green, blush pink.
const COLORS = {
	bg: "#1a1a1a",
	panel: "#2a2a2a",
	text: "#ffffff",
	textMuted: "#aaaaaa",
	seafoam: "#c4f9e2",
	seafoamStrong: "#14b8a6",
	blush: "#f7c6c7",
	blushStrong: "#f9c4d2",
	errorBg: "#3a2222",
	errorBorder: "#8a4a4a",
	errorText: "#f7c6c7",
};

export default function App() {
	const [url, setUrl] = useState("");
	const [highlights, setHighlights] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);
	const [elapsedMs, setElapsedMs] = useState(0);

	useEffect(() => {
		if (!loading) return;
		const startedAt = Date.now();
		const interval = setInterval(() => {
			setElapsedMs(Date.now() - startedAt);
		}, 500);
		return () => clearInterval(interval);
	}, [loading]);

	const analyzeVod = async (e) => {
		e.preventDefault();
		setLoading(true);
		setError(null);
		setElapsedMs(0);

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

		try {
			const response = await fetch(`${API_BASE}/api/analyze`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ url }),
				signal: controller.signal,
			});

			const data = await response.json();

			if (!response.ok) {
				// The backend tells us *why* it failed via `reason`, so a scrape
				// timeout and "this VOD genuinely has no chat" read differently.
				if (data.reason === "timeout") {
					throw new Error(
						"Scraping timed out. This VOD's chat replay might be huge, or Twitch is being slow right now — try again or try a shorter VOD."
					);
				}
				throw new Error(data.error || `Request failed (${response.status})`);
			}

			setHighlights(data.highlights || []);
			if (!data.highlights || data.highlights.length === 0) {
				setError(
					"No highlights found. Chat was scraped fine, but nothing stood out as a hype moment."
				);
			}
		} catch (err) {
			console.error("Error analyzing VOD:", err);
			const message =
				err.name === "AbortError"
					? "This is taking way too long, so we gave up. The VOD's chat replay might not be available — try a different link."
					: err.message || "Something went wrong analyzing that VOD.";
			setError(message);
			setHighlights([]);
		} finally {
			clearTimeout(timeoutId);
			setLoading(false);
		}
	};

	const stageText = LOADING_STAGES.filter((s) => elapsedMs >= s.afterMs).pop()?.text;

	return (
		<div
			style={{
				minHeight: "100vh",
				background: COLORS.bg,
				color: COLORS.text,
			}}>
			<div
				style={{
					padding: "2rem",
					maxWidth: "600px",
					margin: "0 auto",
					fontFamily: "sans-serif",
				}}>
				<h1 style={{ color: COLORS.blush, fontFamily: "serif", marginBottom: "1.5rem" }}>
					PixelPulse VOD Analyzer
				</h1>

				<form
					onSubmit={analyzeVod}
					style={{
						display: "flex",
						gap: "1rem",
						marginBottom: "2rem",
						background: COLORS.panel,
						padding: "1rem",
						borderRadius: "1rem 0.25rem",
					}}>
					<input
						type="text"
						value={url}
						onChange={(e) => setUrl(e.target.value)}
						placeholder="Paste Twitch VOD link here..."
						style={{
							flex: 1,
							padding: "0.75rem",
							borderRadius: "1rem 0.25rem",
							border: "none",
							background: COLORS.bg,
							color: COLORS.seafoam,
							outline: "none",
						}}
					/>
					<button
						type="submit"
						disabled={loading}
						style={{
							padding: "0.75rem 1.5rem",
							background: COLORS.seafoam,
							color: COLORS.bg,
							border: "none",
							borderRadius: "1rem 0.25rem",
							cursor: loading ? "wait" : "pointer",
							fontWeight: "bold",
							display: "flex",
							alignItems: "center",
							gap: "0.5rem",
							opacity: loading ? 0.85 : 1,
						}}>
						{loading && (
							<span
								style={{
									width: "0.9rem",
									height: "0.9rem",
									border: `2px solid ${COLORS.bg}`,
									borderTopColor: "transparent",
									borderRadius: "50%",
									display: "inline-block",
									animation: "pixelpulse-spin 0.8s linear infinite",
								}}
							/>
						)}
						{loading ? "Scanning Pixels..." : "Find Highlights"}
					</button>
				</form>

				<style>{`
					@keyframes pixelpulse-spin {
						to { transform: rotate(360deg); }
					}
				`}</style>

				{loading && (
					<div
						style={{
							padding: "0.85rem 1rem",
							marginBottom: "1.5rem",
							background: COLORS.panel,
							border: `1px solid ${COLORS.seafoamStrong}`,
							borderRadius: "1rem 0.25rem",
							color: COLORS.seafoam,
							display: "flex",
							justifyContent: "space-between",
							gap: "1rem",
						}}>
						<span>{stageText}</span>
						<span style={{ opacity: 0.7 }}>{Math.floor(elapsedMs / 1000)}s</span>
					</div>
				)}

				{error && (
					<div
						style={{
							padding: "1rem",
							marginBottom: "1.5rem",
							background: COLORS.errorBg,
							border: `1px solid ${COLORS.errorBorder}`,
							borderRadius: "1rem 0.25rem",
							color: COLORS.errorText,
						}}>
						{error}
					</div>
				)}

				<div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
					{highlights.map((clip) => (
						<div
							key={clip.id}
							style={{
								padding: "1rem",
								background: COLORS.panel,
								borderRadius: "1rem 0.25rem",
								borderLeft: `6px solid ${COLORS.seafoamStrong}`,
							}}>
							<strong
								style={{
									display: "block",
									fontSize: "1.2rem",
									marginBottom: "0.25rem",
									color: COLORS.blush,
								}}>
								{clip.timestamp}
							</strong>
							<span style={{ color: COLORS.textMuted }}>{clip.reason}</span>
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
