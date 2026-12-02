import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App";
import { applyDark } from "./design/theme";
import { applyTokens } from "./design/tokens";

applyTokens(); // design tokens -> CSS variables, before the first paint
applyDark(); // dark only, before the first paint

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
