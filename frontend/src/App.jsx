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

// Rotate highlight cards through the BluOS pastel spectrum.
const HUES = ["hue-pink", "hue-lavender", "hue-blue", "hue-mint", "hue-yellow", "hue-peach"];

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
		<div className="app-shell">
			<div className="app-header">
				<h1 className="mavscript-heading" style={{ fontSize: "var(--text-2xl)" }}>
					PixelPulse
				</h1>
				<p style={{ color: "var(--text-muted)", margin: 0 }}>
					Paste a Twitch VOD, get back the moments chat lost it.
				</p>
			</div>

			<form onSubmit={analyzeVod} className="mavscript-card">
				<div className="bluos-field">
					<label className="bluos-field-label" htmlFor="vod-url">
						Twitch VOD link
					</label>
					<input
						id="vod-url"
						type="text"
						className="bluos-input"
						value={url}
						onChange={(e) => setUrl(e.target.value)}
						placeholder="https://www.twitch.tv/videos/..."
					/>
				</div>
				<button type="submit" className="mavscript-button" disabled={loading}>
					{loading ? "Scanning Pixels..." : "Find Highlights"}
				</button>
			</form>

			{loading && (
				<div className="bluos-toast" style={{ marginBottom: "var(--space-5)", width: "100%" }}>
					<span style={{ flex: 1 }}>{stageText}</span>
					<span style={{ color: "var(--text-faint)" }}>{Math.floor(elapsedMs / 1000)}s</span>
				</div>
			)}

			{error && (
				<div className="mavscript-card">
					<span className="bluos-tag hue-pink" style={{ marginBottom: "var(--space-2)" }}>
						heads up
					</span>
					<p style={{ margin: "var(--space-2) 0 0", color: "var(--text-body)" }}>{error}</p>
				</div>
			)}

			{highlights.map((clip, i) => (
				<div key={clip.id ?? i} className="mavscript-card">
					<span className={`bluos-tag ${HUES[i % HUES.length]}`}>{clip.timestamp}</span>
					<p style={{ margin: "var(--space-3) 0 0", color: "var(--text-body)" }}>
						{clip.reason}
					</p>
				</div>
			))}
		</div>
	);
}
