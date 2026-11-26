import React from "react";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import App from "./App";

const samples = [
  {
    id: "a",
    title: "Casa luminosa en Pocitos",
    location: "Pocitos, Montevideo",
    operation: "Venta",
    kind: "Casa",
    price: 250000,
    currency: "USD",
    bedrooms: 3,
    bathrooms: 2,
    area: 150,
    image: "https://example.com/casa.jpg",
    description: "Casa de prueba luminosa con jardín.",
    published: true,
  },
  {
    id: "b",
    title: "Proyecto nuevo en Pocitos",
    location: "Pocitos, Montevideo",
    operation: "En pozo",
    kind: "Apartamento",
    price: 180000,
    currency: "USD",
    bedrooms: 2,
    bathrooms: 1,
    area: 70,
    image: "https://example.com/pozo.jpg",
    description: "Proyecto de ejemplo con dos dormitorios.",
    published: true,
  },
  {
    id: "c",
    title: "Tierra para nuevo desarrollo",
    location: "Carrasco, Montevideo",
    operation: "Venta",
    kind: "Terreno",
    price: 650000,
    currency: "USD",
    bedrooms: 0,
    bathrooms: 0,
    area: 24000,
    image: "https://example.com/tierra.jpg",
    description: "Tierra de ejemplo para un nuevo desarrollo.",
    published: true,
  },
];
beforeEach(() => {
  history.replaceState({}, "", "/");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (url) => ({
      ok: true,
      json: async () =>
        url === "/api/auth/login"
          ? {
              access_token: "test-session-token",
              expires_in: 3600,
              username: "gmp",
            }
          : structuredClone(samples),
    })),
  );
});

it("muestra el catálogo y combina barrio, dormitorios, baños y en pozo", async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("button", { name: "Ver Proyecto nuevo en Pocitos" });
  await user.selectOptions(screen.getByLabelText("Barrio"), "Pocitos");
  await user.selectOptions(screen.getByLabelText("Dormitorios"), "2");
  await user.selectOptions(screen.getByLabelText("Baños"), "1");
  await user.click(
    within(screen.getByRole("main")).getByRole("button", {
      name: "En pozo",
      exact: true,
    }),
  );
  expect(
    screen.getByRole("button", { name: "Ver Proyecto nuevo en Pocitos" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Ver Casa luminosa en Pocitos" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Ver Tierra para nuevo desarrollo" }),
  ).not.toBeInTheDocument();
});

it("el apartado de tierras reinicia filtros incompatibles y muestra terrenos", async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("button", {
    name: "Ver Tierra para nuevo desarrollo",
  });
  await user.selectOptions(screen.getByLabelText("Dormitorios"), "3");
  await user.click(
    screen.getByRole("button", { name: "Explorar tierras para desarrollos" }),
  );
  expect(
    screen.getByRole("heading", { name: "Tierras con futuro." }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Ver Tierra para nuevo desarrollo" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Ver Casa luminosa en Pocitos" }),
  ).not.toBeInTheDocument();
});

it("abre la ficha y permite cerrarla", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(
    await screen.findByRole("button", { name: "Ver Casa luminosa en Pocitos" }),
  );
  const dialog = screen.getByRole("dialog", {
    name: "Casa luminosa en Pocitos",
  });
  expect(
    within(dialog).getByText("Casa de prueba luminosa con jardín."),
  ).toBeVisible();
  expect(
    within(dialog).getByRole("link", { name: "Consultar por esta propiedad" }),
  ).toHaveAttribute(
    "href",
    expect.stringContaining("https://wa.me/59894163486"),
  );
  await user.click(within(dialog).getByRole("button", { name: "Cerrar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("muestra un error recuperable si la API falla", async () => {
  fetch.mockRejectedValueOnce(new Error("Sin conexión al catálogo"));
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Sin conexión");
  await user.click(screen.getByRole("button", { name: "Reintentar" }));
  await screen.findByRole("button", { name: "Ver Casa luminosa en Pocitos" });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("muestra el estado vacío y permite restablecer la búsqueda", async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("button", { name: "Ver Casa luminosa en Pocitos" });
  await user.type(
    screen.getByPlaceholderText("Barrio, ciudad o zona"),
    "Atlantida",
  );
  await user.click(screen.getByRole("button", { name: "Buscar propiedades" }));
  expect(
    screen.getByText("No encontramos propiedades con esos filtros."),
  ).toBeVisible();
  await user.click(
    screen.getByRole("button", { name: "Ver todas las propiedades" }),
  );
  expect(
    screen.getByRole("button", { name: "Ver Casa luminosa en Pocitos" }),
  ).toBeInTheDocument();
});

it("rechaza credenciales administrativas inválidas sin revelar el panel", async () => {
  history.replaceState({}, "", "/admin");
  const user = userEvent.setup();
  render(<App />);
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
  fetch.mockResolvedValueOnce({
    ok: false,
    status: 401,
    json: async () => ({ detail: "Credenciales inválidas" }),
  });
  await user.type(screen.getByLabelText("Usuario"), "gmp");
  await user.type(
    screen.getByLabelText("Contrase\u00f1a"),
    "invalid-token-with-more-than-32-characters",
  );
  await user.click(screen.getByRole("button", { name: "Ingresar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Credenciales inválidas",
  );
  expect(
    screen.queryByRole("button", { name: "Nueva propiedad" }),
  ).not.toBeInTheDocument();
});

it("permite al administrador publicar y editar una propiedad sin persistir su token", async () => {
  history.replaceState({}, "", "/admin");
  const user = userEvent.setup();
  render(<App />);
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
  await user.type(screen.getByLabelText("Usuario"), "gmp");
  await user.type(
    screen.getByLabelText("Contrase\u00f1a"),
    "test-admin-token-with-more-than-32-characters",
  );
  await user.click(screen.getByRole("button", { name: "Ingresar" }));
  await user.click(
    await screen.findByRole("button", { name: "Nueva propiedad" }),
  );
  const dialog = screen.getByRole("dialog", { name: "Nueva propiedad" });
  for (const [label, value] of [
    ["Título", "Nueva casa de prueba"],
    ["Barrio y ciudad", "Pocitos, Montevideo"],
    ["Precio", "150000"],
    ["Superficie (m²)", "80"],
    ["Descripción", "Casa de prueba para verificar publicación."],
    [
      "URL HTTPS de la foto o ruta de foto subida",
      "https://example.com/test.jpg",
    ],
  ]) {
    await user.type(within(dialog).getByLabelText(label), value);
  }
  await user.click(
    within(dialog).getByRole("button", { name: "Guardar propiedad" }),
  );
  await screen.findByText("Propiedad guardada correctamente.");
  const post = fetch.mock.calls.find(
    ([url, options]) =>
      url === "/api/admin/properties" && options?.method === "POST",
  );
  expect(JSON.parse(post[1].body)).toMatchObject({
    title: "Nueva casa de prueba",
    published: true,
  });
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);
  await user.click(
    screen.getByRole("button", { name: "Editar Casa luminosa en Pocitos" }),
  );
  const edit = screen.getByRole("dialog", { name: "Editar propiedad" });
  await user.clear(within(edit).getByLabelText("Título"));
  await user.type(within(edit).getByLabelText("Título"), "Casa actualizada");
  await user.click(
    within(edit).getByRole("button", { name: "Guardar propiedad" }),
  );
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(
        ([url, options]) =>
          url === "/api/admin/properties/a" && options?.method === "PUT",
      ),
    ).toBe(true),
  );
});

it("sube una foto al editar y muestra la confirmación sin exponer credenciales", async () => {
  history.replaceState({}, "", "/admin");
  const user = userEvent.setup();
  render(<App />);
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
  await user.type(screen.getByLabelText("Usuario"), "gmp");
  await user.type(
    screen.getByLabelText("Contrase\u00f1a"),
    "test-admin-token-with-more-than-32-characters",
  );
  await user.click(screen.getByRole("button", { name: "Ingresar" }));
  await user.click(
    await screen.findByRole("button", {
      name: "Editar Casa luminosa en Pocitos",
    }),
  );
  fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ url: "/api/images/test-image.jpg" }),
  });
  const file = new File(["image-content"], "photo.png", { type: "image/png" });
  await user.upload(screen.getByLabelText(/Subir foto/), file);
  expect(
    await screen.findByText(
      "Foto subida. Guarda la propiedad para publicarla.",
    ),
  ).toBeVisible();
  expect(
    screen.getByLabelText("URL HTTPS de la foto o ruta de foto subida"),
  ).toHaveValue("/api/images/test-image.jpg");
  const call = fetch.mock.calls.find(([url]) => url === "/api/admin/images");
  expect(call[1].body).toBeInstanceOf(FormData);
});

it("permite ordenar, cambiar operación y abrir el menú de navegación", async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("button", { name: "Ver Casa luminosa en Pocitos" });
  await user.selectOptions(
    screen.getByLabelText("Ordenar propiedades"),
    "menor",
  );
  expect(screen.getAllByRole("article")[0]).toHaveTextContent(
    "Proyecto nuevo en Pocitos",
  );
  await user.click(
    screen.getByRole("button", { name: "Alquilar", exact: true }),
  );
  expect(
    screen.getByText("No encontramos propiedades con esos filtros."),
  ).toBeVisible();
  await user.click(
    screen.getByRole("button", { name: "Ver todas las propiedades" }),
  );
  await user.click(screen.getByRole("button", { name: "Menú" }));
  expect(screen.getByRole("button", { name: "Menú" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await user.click(
    screen.getByRole("link", { name: "Tierras para desarrollos" }),
  );
  expect(screen.getByRole("button", { name: "Menú" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});
