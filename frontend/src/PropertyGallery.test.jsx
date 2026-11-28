import React from "react";
import { render, screen, within, fireEvent } from "@testing-library/react";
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
  fireEvent.load(screen.getByRole("img", { name: "Casa GMP, foto 1 de 3" }));
  expect(
    screen.getByRole("img", { name: "Casa GMP, foto 1 de 3" }),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Ver foto 2" }));
  expect(screen.getByText("Cargando imagen…")).toBeVisible();
  const selected = screen.getByRole("img", { name: "Casa GMP, foto 2 de 3" });
  expect(selected).toHaveAttribute("data-loading", "true");
  fireEvent.load(selected);
  expect(selected).not.toHaveAttribute("data-loading");
  expect(screen.queryByText("Cargando imagen…")).not.toBeInTheDocument();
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
    "https://api.example.com/api/images/test.jpg?w=960&format=webp",
  );
  expect(
    screen.queryByRole("button", { name: "Foto siguiente" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Ampliar foto", exact: true }),
  ).toBeVisible();
});

it("amplía la foto actual, permite recorrer la galería y devuelve el foco a la ficha", async () => {
  const user = userEvent.setup();
  render(
    <PropertyGallery
      property={{
        title: "Casa GMP",
        images: ["/images/1.jpg", "/images/2.jpg", "/images/3.jpg"],
      }}
    />,
  );
  await user.click(
    screen.getByRole("button", { name: "Ver foto 2", exact: true }),
  );
  const trigger = screen.getByRole("button", {
    name: "Ampliar foto",
    exact: true,
  });
  await user.click(trigger);
  const viewer = screen.getByRole("dialog", {
    name: "Galería ampliada de Casa GMP",
  });
  expect(
    within(viewer).getByRole("img", { name: "Casa GMP, foto ampliada 2 de 3" }),
  ).toHaveAttribute("src", "/images/2.jpg");
  expect(
    within(viewer).getByRole("button", { name: "Cerrar vista ampliada" }),
  ).toHaveFocus();
  expect(document.documentElement).toHaveClass("image-viewer-open");
  await user.tab({ shift: true });
  expect(
    within(viewer).getByRole("button", { name: "Ampliar foto 3", exact: true }),
  ).toHaveFocus();
  await user.tab();
  expect(
    within(viewer).getByRole("button", { name: "Cerrar vista ampliada" }),
  ).toHaveFocus();
  await user.click(
    within(viewer).getByRole("button", { name: "Foto siguiente ampliada" }),
  );
  expect(
    within(viewer).getByRole("img", { name: "Casa GMP, foto ampliada 3 de 3" }),
  ).toHaveAttribute("src", "/images/3.jpg");
  await user.keyboard("{ArrowRight}");
  fireEvent.load(
    within(viewer).getByRole("img", { name: "Casa GMP, foto ampliada 1 de 3" }),
  );
  expect(
    within(viewer).getByRole("img", { name: "Casa GMP, foto ampliada 1 de 3" }),
  ).toBeVisible();
  await user.keyboard("{ArrowLeft}");
  fireEvent.load(
    within(viewer).getByRole("img", { name: "Casa GMP, foto ampliada 3 de 3" }),
  );
  expect(
    within(viewer).getByRole("img", { name: "Casa GMP, foto ampliada 3 de 3" }),
  ).toBeVisible();
  await user.keyboard("{Home}");
  expect(within(viewer).getByText("Foto 1 de 3")).toBeVisible();
  await user.keyboard("{End}");
  expect(within(viewer).getByText("Foto 3 de 3")).toBeVisible();
  await user.click(
    within(viewer).getByRole("button", { name: "Ampliar foto 2", exact: true }),
  );
  fireEvent(viewer, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("img", { name: "Casa GMP, foto 2 de 3" }),
  ).toHaveAttribute("src", "/images/2.jpg");
  expect(trigger).toHaveFocus();
  expect(document.documentElement).not.toHaveClass("image-viewer-open");
});

it("muestra una sola foto ampliada sin navegación innecesaria y cierra con el botón", async () => {
  const user = userEvent.setup();
  render(
    <PropertyGallery
      property={{ title: "Casa API", image: "/api/images/one.jpg" }}
      api="https://api.example.com"
    />,
  );
  await user.click(
    screen.getByRole("button", { name: "Ampliar foto", exact: true }),
  );
  const viewer = screen.getByRole("dialog", {
    name: "Galería ampliada de Casa API",
  });
  expect(within(viewer).getByRole("img")).toHaveAttribute(
    "src",
    "https://api.example.com/api/images/one.jpg?w=1600&format=webp",
  );
  expect(
    within(viewer).queryByRole("button", { name: "Foto siguiente ampliada" }),
  ).not.toBeInTheDocument();
  await user.click(
    within(viewer).getByRole("button", { name: "Cerrar vista ampliada" }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
