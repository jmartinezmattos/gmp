import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import PropertyGallery from "./PropertyGallery.jsx";

it("recorre todas las fotos y permite elegir una miniatura", async () => {
  const user = userEvent.setup();
  render(
    <PropertyGallery
      property={{
        title: "Casa GMP",
        images: ["/images/1.jpg", "/images/2.jpg", "/images/3.jpg"],
      }}
    />,
  );
  expect(
    screen.getByRole("img", { name: "Casa GMP, foto 1 de 3" }),
  ).toHaveAttribute("src", "/images/1.jpg");
  await user.click(screen.getByRole("button", { name: "Foto anterior" }));
  expect(
    screen.getByRole("img", { name: "Casa GMP, foto 3 de 3" }),
  ).toHaveAttribute("src", "/images/3.jpg");
  await user.click(screen.getByRole("button", { name: "Foto siguiente" }));
  expect(
    screen.getByRole("img", { name: "Casa GMP, foto 1 de 3" }),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Ver foto 2" }));
  expect(
    screen.getByRole("img", { name: "Casa GMP, foto 2 de 3" }),
  ).toHaveAttribute("src", "/images/2.jpg");
  expect(screen.getByRole("button", { name: "Ver foto 2" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("mantiene compatibilidad con una sola foto del backend", () => {
  render(
    <PropertyGallery
      property={{ title: "Casa API", image: "/api/images/test.jpg" }}
      api="https://api.example.com"
    />,
  );
  expect(screen.getByRole("img")).toHaveAttribute(
    "src",
    "https://api.example.com/api/images/test.jpg",
  );
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
