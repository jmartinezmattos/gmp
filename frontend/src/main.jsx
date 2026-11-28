import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App";

const root = document.getElementById("root");
const data = document.getElementById("gmp-bootstrap");
if (data && root.dataset.ssr === "true") {
  const bootstrap = JSON.parse(data.textContent);
  hydrateRoot(
    root,
    <App initialUrl={bootstrap.url} initialData={bootstrap.data} />,
  );
} else createRoot(root).render(<App />);
