/** @format */

import { useEffect, useRef, useState } from "react";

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

export default function App() {
	const [url, setUrl] = useState("");
	const [highlights, setHighlights] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);
	const [elapsedMs, setElapsedMs] = useState(0);
	const abortRef = useRef(null);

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
		abortRef.current = controller;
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
				throw new Error(data.error || `Request failed (${response.status})`);
			}

			setHighlights(data.highlights || []);
			if (!data.highlights || data.highlights.length === 0) {
				setError(
					"No highlights found. This VOD might not have a fetchable chat replay, or chat was too quiet."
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
				padding: "2rem",
				maxWidth: "600px",
				margin: "0 auto",
				fontFamily: "sans-serif",
				color: "#333333",
			}}>
			<h1 style={{ color: "#14b8a6" }}>PixelPulse VOD Analyzer</h1>

			<form
				onSubmit={analyzeVod}
				style={{ display: "flex", gap: "1rem", marginBottom: "2rem" }}>
				<input
					type="text"
					value={url}
					onChange={(e) => setUrl(e.target.value)}
					placeholder="Paste Twitch VOD link here..."
					style={{
						flex: 1,
						padding: "0.75rem",
						borderRadius: "1rem 0.25rem",
						border: "1px solid #ccc",
					}}
				/>
				<button
					type="submit"
					disabled={loading}
					style={{
						padding: "0.75rem 1.5rem",
						background: "#333333",
						color: "#f7c6c7",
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
								border: "2px solid #f7c6c7",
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
						background: "#f2fbf8",
						border: "1px solid #c4f9e2",
						borderRadius: "1rem 0.25rem",
						color: "#0f766e",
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
						background: "#fdeceb",
						border: "1px solid #f7c6c7",
						borderRadius: "1rem 0.25rem",
						color: "#8a2f2f",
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
							background: "#f9f9f9",
							borderRadius: "1rem 0.25rem",
							borderLeft: "6px solid #14b8a6",
							boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
						}}>
						<strong
							style={{
								display: "block",
								fontSize: "1.2rem",
								marginBottom: "0.25rem",
							}}>
							{clip.timestamp}
						</strong>
						<span style={{ color: "#666" }}>{clip.reason}</span>
					</div>
				))}
			</div>
		</div>
	);
}
