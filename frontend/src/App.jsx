/** @format */

// This file is the whole PixelPulse page: the input box, the button, the
// loading messages, and the list of highlights you get back. React just
// means the page updates itself automatically whenever the data changes,
// instead of us having to manually rewrite bits of HTML.

import { useEffect, useState } from "react";
import TermsSafety from "./TermsSafety.jsx";

// Where our server lives. On your own computer that's localhost; once the
// site is live online, this gets swapped to the real server's address.
const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

// If the server hasn't answered within a minute, we stop waiting and show
// an error instead of leaving the button stuck on "loading" forever. The
// server itself gives up after 45 seconds (see backend/scraper.py), so
// this just gives it a little extra time on top of that before we bail.
const CLIENT_TIMEOUT_MS = 60_000;

// Messages we show while we wait, so it's obvious the app is still working
// and not stuck. They change automatically the longer it takes.
const LOADING_STAGES = [
	{ afterMs: 0, text: "Scraping Twitch chat logs..." },
	{ afterMs: 8_000, text: "Still scraping... long VODs take a bit longer" },
	{ afterMs: 20_000, text: "Handing chat off to Gemini..." },
	{ afterMs: 35_000, text: "Almost there — finding the hype moments..." },
];

// The little colored labels on each highlight cycle through these colors
// so they don't all look the same.
const HUES = ["hue-pink", "hue-lavender", "hue-blue", "hue-mint", "hue-yellow", "hue-peach"];

// A real Twitch video we know has chat in it, so anyone trying the app
// (like a hackathon judge) can click one button and see it work, instead
// of having to go find their own Twitch link first.
const EXAMPLE_VOD_URL = "https://www.twitch.tv/videos/2853306166";

// Chat timestamps look like "12:34" or "1:23:45". This turns that text
// into a plain number of seconds, which we need for the next function.
function timestampToSeconds(timestamp) {
	if (!timestamp) return null;
	const parts = timestamp.split(":").map((p) => parseInt(p, 10));
	if (parts.some(Number.isNaN)) return null;
	while (parts.length < 3) parts.unshift(0);
	const [h, m, s] = parts;
	return h * 3600 + m * 60 + s;
}

// Builds a link that opens the Twitch video and jumps straight to the
// moment a highlight happened, instead of making you scrub through the
// whole video to find it yourself.
function vodLinkAt(vodId, timestamp) {
	const seconds = timestampToSeconds(timestamp);
	if (!vodId || seconds === null) return null;
	const h = Math.floor(seconds / 3600);
	const m = Math.floor((seconds % 3600) / 60);
	const s = seconds % 60;
	return `https://www.twitch.tv/videos/${vodId}?t=${h}h${m}m${s}s`;
}

export default function App() {
	// Everything the page needs to remember, in plain words:
	const [url, setUrl] = useState("");                    // what's typed in the input box
	const [highlights, setHighlights] = useState([]);       // the hype moments we got back
	const [vodId, setVodId] = useState(null);                // which video those highlights belong to
	const [messagesScanned, setMessagesScanned] = useState(null); // how many chat messages we looked at
	const [loading, setLoading] = useState(false);           // are we waiting on the server right now?
	const [error, setError] = useState(null);                // a message to show if something went wrong
	const [elapsedMs, setElapsedMs] = useState(0);            // how long we've been waiting, in milliseconds
	const [showTerms, setShowTerms] = useState(false);        // is the Terms & Safety panel open?

	// While we're loading, this ticks a stopwatch twice a second so we can
	// show "12s" next to the loading message and swap in a new message the
	// longer it takes.
	useEffect(() => {
		if (!loading) return;
		const startedAt = Date.now();
		const interval = setInterval(() => {
			setElapsedMs(Date.now() - startedAt);
		}, 500);
		return () => clearInterval(interval);
	}, [loading]);

	// This does the actual work: send the VOD link to our server, wait for
	// the highlights to come back, and update the page either way.
	const runAnalysis = async (vodUrl) => {
		setLoading(true);
		setError(null);
		setElapsedMs(0);

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

		try {
			const response = await fetch(`${API_BASE}/api/analyze`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ url: vodUrl }),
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
			setVodId(data.vod_id || null);
			setMessagesScanned(typeof data.messages_scanned === "number" ? data.messages_scanned : null);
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

	// Runs when someone submits the form (types a link and hits the button).
	const onSubmit = (e) => {
		e.preventDefault();
		runAnalysis(url);
	};

	// Runs when someone clicks "Try an example VOD" -- fills in the known
	// example link and runs it immediately, no typing needed.
	const tryExample = () => {
		setUrl(EXAMPLE_VOD_URL);
		runAnalysis(EXAMPLE_VOD_URL);
	};

	// Picks whichever loading message matches how long we've been waiting.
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

			<form onSubmit={onSubmit} className="mavscript-card">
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
				<div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
					<button type="submit" className="mavscript-button" disabled={loading}>
						{loading ? "Scanning Pixels..." : "Find Highlights"}
					</button>
					<button
						type="button"
						className="mavscript-button small"
						onClick={tryExample}
						disabled={loading}
						style={{ background: "var(--surface-hover)", color: "var(--text-body)" }}>
						Try an example VOD
					</button>
				</div>
			</form>

			{/* Shown only while we're waiting on the server */}
			{loading && (
				<div className="bluos-toast" style={{ marginBottom: "var(--space-5)", width: "100%" }}>
					<span style={{ flex: 1 }}>{stageText}</span>
					<span style={{ color: "var(--text-faint)" }}>{Math.floor(elapsedMs / 1000)}s</span>
				</div>
			)}

			{/* Shown only if something went wrong (bad link, timeout, no chat found, etc) */}
			{error && (
				<div className="mavscript-card">
					<span className="bluos-tag hue-pink" style={{ marginBottom: "var(--space-2)" }}>
						heads up
					</span>
					<p style={{ margin: "var(--space-2) 0 0", color: "var(--text-body)" }}>{error}</p>
				</div>
			)}

			{/* A quick "here's what we found" summary line above the results */}
			{!loading && highlights.length > 0 && (
				<p style={{ color: "var(--text-faint)", fontSize: "var(--text-sm)", margin: "0 0 var(--space-4)" }}>
					Scanned {messagesScanned ?? "?"} chat messages → found {highlights.length} highlight
					{highlights.length === 1 ? "" : "s"}
				</p>
			)}

			{/* One card per highlight clip. If we know the video's ID, the
			    start time becomes a clickable link that jumps right to that
			    moment. Each clip also shows a title, a hype score bar, and
			    the emotes that spiked, so you know at a glance if it's
			    worth clipping before you even click through. */}
			{highlights.map((clip, i) => {
				const link = vodLinkAt(vodId, clip.start_time);
				const hue = HUES[i % HUES.length];
				const score = typeof clip.hype_score === "number" ? Math.round(clip.hype_score) : null;
				return (
					<div key={i} className="mavscript-card">
						<h3 style={{ margin: "0 0 var(--space-2)", fontFamily: "var(--font-hand-heading)", color: "var(--text-body)" }}>
							{clip.title}
						</h3>

						<div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", flexWrap: "wrap", marginBottom: "var(--space-3)" }}>
							{link ? (
								<a href={link} target="_blank" rel="noopener noreferrer" className={`bluos-tag ${hue}`}>
									▶ {clip.start_time}
									{clip.end_time ? `–${clip.end_time}` : ""}
								</a>
							) : (
								<span className={`bluos-tag ${hue}`}>
									{clip.start_time}
									{clip.end_time ? `–${clip.end_time}` : ""}
								</span>
							)}
							{typeof clip.duration_seconds === "number" && (
								<span style={{ color: "var(--text-faint)", fontSize: "var(--text-xs)" }}>
									{clip.duration_seconds}s clip
								</span>
							)}
						</div>

						{/* Hype score bar -- a quick visual read on how intense chat got */}
						{score !== null && (
							<div style={{ marginBottom: "var(--space-3)" }}>
								<div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-xs)", color: "var(--text-faint)", marginBottom: "0.2rem" }}>
									<span>Hype score</span>
									<span>{score}/100</span>
								</div>
								<div style={{ height: "0.4rem", borderRadius: "var(--radius-pill)", background: "var(--surface-field)", overflow: "hidden" }}>
									<div style={{ width: `${score}%`, height: "100%", background: "var(--pastel-spectrum)" }} />
								</div>
							</div>
						)}

						{Array.isArray(clip.dominant_emotes) && clip.dominant_emotes.length > 0 && (
							<div className="tag-row" style={{ marginBottom: "var(--space-3)" }}>
								{clip.dominant_emotes.map((emote, j) => (
									<span key={j} className={`bluos-tag ${HUES[(i + j + 1) % HUES.length]}`}>
										{emote}
									</span>
								))}
							</div>
						)}

						<p style={{ margin: 0, color: "var(--text-body)" }}>{clip.summary}</p>
					</div>
				);
			})}

			{showTerms && (
				<TermsSafety onClose={() => setShowTerms(false)} />
			)}

			<footer
				style={{
					marginTop: "var(--space-8)",
					paddingTop: "var(--space-5)",
					borderTop: "1px dashed var(--border-hairline)",
					display: "flex",
					flexWrap: "wrap",
					gap: "var(--space-4)",
					justifyContent: "center",
					fontSize: "var(--text-sm)",
				}}>
				<a href="https://github.com/MavScriptBlu/PixelPulse" target="_blank" rel="noopener noreferrer">
					GitHub
				</a>
				<button
					type="button"
					onClick={() => setShowTerms((v) => !v)}
					style={{
						background: "none",
						border: "none",
						padding: 0,
						font: "inherit",
						color: "var(--pastel-blue)",
						textDecoration: "underline",
						cursor: "pointer",
					}}>
					Terms &amp; Safety
				</button>
				<span style={{ color: "var(--text-faint)" }}>Built for Pixel Forge AI Hackathon</span>
			</footer>
		</div>
	);
}
