import React from "react";
import { renderToString } from "react-dom/server";
import App from "./App.jsx";

export function renderPage(initialUrl, initialData) {
  return renderToString(
    <App initialUrl={initialUrl} initialData={initialData} />,
  );
}
