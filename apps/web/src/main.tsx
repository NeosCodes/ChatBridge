import { createRoot } from "react-dom/client";
import { App } from "@bridgechat/ui";

const root = document.getElementById("root");
if (!root) throw new Error("Kein #root-Element gefunden");
createRoot(root).render(<App />);
