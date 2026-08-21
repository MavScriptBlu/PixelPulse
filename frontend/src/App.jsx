/** @format */

import { useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

export default function App() {
	const [url, setUrl] = useState("");
	const [highlights, setHighlights] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);

	const analyzeVod = async (e) => {
		e.preventDefault();
		setLoading(true);
		setError(null);

		try {
			const response = await fetch(`${API_BASE}/api/analyze`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ url }),
			});

			const data = await response.json();

			if (!response.ok) {
				throw new Error(data.error || `Request failed (${response.status})`);
			}

			setHighlights(data.highlights || []);
		} catch (err) {
			console.error("Error analyzing VOD:", err);
			setError(err.message || "Something went wrong analyzing that VOD.");
			setHighlights([]);
		} finally {
			setLoading(false);
		}
	};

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
						cursor: "pointer",
						fontWeight: "bold",
					}}>
					{loading ? "Scanning Pixels..." : "Find Highlights"}
				</button>
			</form>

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
