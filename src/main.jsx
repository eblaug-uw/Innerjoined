import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router";
import "./css/index.css";
import App from "./App.jsx";
import { loadQueryDb } from "./lib/queryDb";

loadQueryDb().catch(() => {});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
