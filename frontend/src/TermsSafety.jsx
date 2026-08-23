/** @format */

// The "Terms & Safety" panel that pops up when someone clicks the footer
// link. It's plain text explaining what the app does with your data --
// no legal jargon, just the honest short version.
export default function TermsSafety({ onClose }) {
	return (
		<div className="mavscript-card" role="dialog" aria-label="Terms and safety">
			<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
				<h2 className="mavscript-heading" style={{ fontSize: "var(--text-lg)", margin: 0 }}>
					Terms &amp; Safety
				</h2>
				<button
					type="button"
					className="mavscript-button small"
					onClick={onClose}
					aria-label="Close">
					Close
				</button>
			</div>

			<div style={{ color: "var(--text-body)", marginTop: "var(--space-4)", lineHeight: "var(--leading-body)" }}>
				<p>
					<strong>What this tool does:</strong> PixelPulse reads the <em>public</em> chat replay
					of a Twitch VOD you paste in, and sends that chat text to Google Gemini to find
					moments worth clipping. It doesn't touch your Twitch account, doesn't require login,
					and doesn't store chat logs after your request finishes.
				</p>
				<p>
					<strong>Third parties involved:</strong> chat text for the VOD you submit is sent to
					Google's Gemini API for analysis. Don't paste VODs whose chat you don't have the
					right to process this way.
				</p>
				<p>
					<strong>AI can be wrong:</strong> highlights are AI-generated guesses based on chat
					activity, not a guarantee anything actually happened at that timestamp. Always check
					the clip yourself before using it.
				</p>
				<p>
					<strong>Not affiliated with Twitch or Google.</strong> PixelPulse is an independent
					hackathon project and isn't endorsed by either.
				</p>
				<p style={{ marginBottom: 0 }}>
					<strong>Be a decent human:</strong> don't use this to target, harass, or dox anyone
					based on chat activity. Respect the streamer and community whose VOD you're analyzing.
				</p>
			</div>
		</div>
	);
}
