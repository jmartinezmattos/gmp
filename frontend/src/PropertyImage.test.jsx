import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it } from "vitest";
import PropertyImage from "./PropertyImage.jsx";

it("muestra una alternativa si la foto falta o falla y vuelve a intentar al cambiar su URL", () => {
  const { rerender } = render(
    <PropertyImage src="https://example.com/missing.jpg" alt="Casa" />,
  );
  fireEvent.error(screen.getByRole("img"));
  expect(screen.getByRole("img")).toHaveAttribute(
    "src",
    "/images/property-placeholder.svg",
  );
  rerender(<PropertyImage src="https://example.com/new.jpg" alt="Casa" />);
  expect(screen.getByRole("img")).toHaveAttribute(
    "src",
    "https://example.com/new.jpg",
  );
  rerender(<PropertyImage alt="Casa" />);
  expect(screen.getByRole("img")).toHaveAttribute(
    "src",
    "/images/property-placeholder.svg",
  );
});
