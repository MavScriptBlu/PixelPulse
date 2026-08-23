/** @format */

// This is the very first file that runs. All it does is say "put the App
// component into the empty <div id="root"> in index.html" and load our
// colors/fonts stylesheet. Everything you actually see lives in App.jsx.

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles/theme.css";

ReactDOM.createRoot(document.getElementById("root")).render(
	<React.StrictMode>
		<App />
	</React.StrictMode>
);
