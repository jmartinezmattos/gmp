import React from "react";
import {
  render,
  screen,
  within,
  waitFor,
  fireEvent,
} from "@testing-library/react";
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
    operation: "Alquiler",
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
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:private-test-photo"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (url) => ({
      ok: true,
      headers: new Headers({ "Content-Type": "image/jpeg" }),
      blob: async () => new Blob(["local-test-image"], { type: "image/jpeg" }),
      json: async () =>
        url === "/api/auth/login"
          ? {
              access_token: "test-session-token",
              expires_in: 3600,
              username: "gmp",
            }
          : url === "/api/admin/neighborhoods"
            ? [
                {
                  id: "pocitos",
                  department: "Montevideo",
                  city: "Montevideo",
                  name: "Pocitos",
                },
              ]
            : url === "/api/site-config"
              ? { leadsEnabled: false, retentionDays: 90 }
              : url.startsWith("/api/properties/")
                ? structuredClone(
                    samples.find(
                      (p) =>
                        p.id === url.split("/").at(-1) ||
                        p.reference === url.split("/").at(-1),
                    ),
                  )
                : structuredClone(samples),
    })),
  );
});

it("muestra el catálogo de a seis y reinicia la lista al cambiar el orden", async () => {
  const user = userEvent.setup();
  const properties = Array.from({ length: 13 }, (_, index) => ({
    ...samples[0],
    id: `casa-${index + 1}`,
    title: `Casa ${index + 1}`,
    price: samples[0].price + index,
  }));
  render(<App initialData={{ properties }} />);

  expect(screen.getAllByRole("article")).toHaveLength(6);
  expect(screen.getByText("13 propiedades")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Ver más" }));
  expect(screen.getAllByRole("article")).toHaveLength(12);
  expect(screen.getByRole("button", { name: "Ver Casa 7" })).toHaveFocus();
  const whatsappLink = screen.getByRole("link", {
    name: "Consultar por WhatsApp sobre Casa 7",
  });
  const contact = new URL(whatsappLink.href);
  expect(contact.origin + contact.pathname).toBe("https://wa.me/59894163486");
  expect(contact.searchParams.get("text")).toContain("Casa 7");
  expect(contact.searchParams.get("text")).toContain(
    `${location.origin}/propiedades/casa-7/casa-7`,
  );
  await user.click(screen.getByRole("button", { name: "Ver más" }));
  expect(screen.getAllByRole("article")).toHaveLength(13);
  expect(screen.queryByRole("button", { name: "Ver más" })).toBeNull();

  await user.selectOptions(
    screen.getByRole("combobox", { name: "Ordenar" }),
    "mayor",
  );
  expect(screen.getAllByRole("article")).toHaveLength(6);
  expect(screen.getAllByRole("article")[0]).toHaveTextContent("Casa 13");
  expect(screen.getByRole("button", { name: "Ver más" })).toBeVisible();
});

it("muestra el catálogo y combina barrio, dormitorios, baños y alquiler", async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("button", { name: "Ver Proyecto nuevo en Pocitos" });
  const panelToggle = screen.getByRole("button", { name: "Filtros" });
  expect(panelToggle).toHaveAttribute("aria-expanded", "false");
  await user.click(screen.getByText("Tipo de propiedad"));
  await user.click(screen.getByRole("checkbox", { name: "Apartamentos" }));
  expect(screen.getAllByRole("article")).toHaveLength(1);
  await user.click(panelToggle);
  expect(panelToggle).toHaveAttribute("aria-expanded", "true");
  await user.click(
    screen.getByText("Ubicación", { selector: ".kind-picker-label" }),
  );
  await user.click(screen.getByRole("checkbox", { name: "Pocitos" }));
  await user.selectOptions(screen.getByLabelText("Dormitorios"), "2");
  await user.selectOptions(screen.getByLabelText("Baños"), "1");
  await user.click(
    within(screen.getByRole("main")).getByRole("button", {
      name: "En alquiler",
      exact: true,
    }),
  );
  await user.click(panelToggle);
  expect(panelToggle).toHaveAttribute("aria-expanded", "false");
  expect(within(panelToggle).getByText("4 activos")).toBeVisible();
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
    within(dialog).getByRole("link", { name: "Consultar por WhatsApp" }),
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
    screen.getByLabelText("Barrio, localidad o referencia"),
    "Atlantida",
  );
  await user.click(screen.getByRole("button", { name: "Buscar propiedades" }));
  expect(
    screen.getByText("No encontramos propiedades con esos filtros."),
  ).toBeVisible();
  await user.click(screen.getByText("Filtros"));
  await user.click(
    screen.getByRole("button", { name: "Limpiar todos los filtros" }),
  );
  expect(
    screen.getByRole("button", { name: "Ver Casa luminosa en Pocitos" }),
  ).toBeInTheDocument();
});

it("restaura filtros y una ficha desde la URL y comparte referencia y enlace por WhatsApp", async () => {
  history.replaceState({}, "", "/?operation=Alquiler&beds=2&propiedad=b");
  const user = userEvent.setup();
  render(<App />);
  const dialog = await screen.findByRole("dialog", { name: samples[1].title });
  const contact = within(dialog).getByRole("link", {
    name: "Consultar por WhatsApp",
  });
  const message = new URL(contact.href).searchParams.get("text");
  expect(message).toContain("Referencia: b");
  expect(message).toContain(
    `${location.origin}/propiedades/b/proyecto-nuevo-en-pocitos`,
  );
  await user.click(within(dialog).getByRole("button", { name: "Cerrar" }));
  expect(screen.getByText("1 activo")).toBeVisible();
  await user.click(screen.getByText("Filtros"));
  expect(screen.getByLabelText("Dormitorios")).toHaveValue("2");
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(location.search).toContain("operation=Alquiler");
  await user.click(
    screen.getByRole("button", { name: /Quitar filtro de dormitorios/ }),
  );
  expect(location.search).not.toContain("beds=");
  await user.click(
    screen.getByRole("button", { name: "Limpiar todos los filtros" }),
  );
  expect(location.search).toBe("");
  expect(screen.getAllByRole("article")).toHaveLength(3);
});

it("actualiza filtros al navegar por el historial sin volver a pedir el catálogo", async () => {
  render(<App />);
  await screen.findByRole("button", { name: `Ver ${samples[0].title}` });
  const requests = fetch.mock.calls.length;
  history.replaceState({}, "", "/?operation=Alquiler");
  fireEvent.popState(window);
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(fetch.mock.calls.length).toBe(requests);
});

it("permite ordenar, cambiar operación y abrir el menú de navegación", async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("button", { name: "Ver Casa luminosa en Pocitos" });
  const panelToggle = screen.getByRole("button", { name: "Filtros" });
  const order = screen.getByRole("combobox", { name: "Ordenar" });
  expect(order).toBeVisible();
  await user.selectOptions(order, "menor");
  expect(screen.getAllByRole("article")[0]).toHaveTextContent(
    "Proyecto nuevo en Pocitos",
  );
  await user.click(
    screen.getByRole("button", { name: "En alquiler", exact: true }),
  );
  expect(panelToggle).toHaveAttribute("aria-expanded", "false");
  expect(
    screen.getByRole("button", { name: "En alquiler", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    screen.getByRole("button", { name: "Ver Proyecto nuevo en Pocitos" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Ver Casa luminosa en Pocitos" }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Todas", exact: true }));
  await user.click(screen.getByRole("button", { name: "Menú" }));
  expect(screen.getByRole("button", { name: "Menú" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await user.click(screen.getByRole("link", { name: "Catálogo", exact: true }));
  await waitFor(() => expect(location.hash).toBe("#propiedades"));
  await user.click(screen.getByRole("button", { name: "Menú" }));
  await user.click(screen.getByRole("link", { name: "Propietarios" }));
  await waitFor(() => expect(location.hash).toBe("#propietarios"));
  expect(document.getElementById("propietarios")).toContainElement(
    screen.getByRole("heading", {
      name: "¿Pensando en vender o alquilar tu propiedad?",
    }),
  );
  expect(screen.getByRole("button", { name: "Menú" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

it("ofrece solo tipos y ubicaciones de propiedades publicadas disponibles", async () => {
  const user = userEvent.setup();
  render(
    <App
      initialData={{
        properties: [
          { ...samples[0], city: "Montevideo", neighborhood: "Pocitos" },
          {
            ...samples[1],
            kind: "Local",
            city: "Ciudad oculta",
            neighborhood: "Barrio oculto",
            published: false,
          },
          {
            ...samples[2],
            kind: "Terreno",
            city: "Ciudad vendida",
            availability: "Vendida",
          },
        ],
      }}
    />,
  );
  await user.click(screen.getByText("Tipo de propiedad"));
  expect(screen.getByRole("checkbox", { name: "Casas" })).toBeInTheDocument();
  expect(
    screen.queryByRole("checkbox", { name: "Locales" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("checkbox", { name: "Terrenos" }),
  ).not.toBeInTheDocument();
  await user.click(
    screen.getByText("Ubicación", { selector: ".kind-picker-label" }),
  );
  expect(
    screen.getByRole("checkbox", { name: "Montevideo" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Pocitos" })).toBeInTheDocument();
  expect(
    screen.queryByRole("checkbox", { name: "Barrio oculto" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("checkbox", { name: "Ciudad vendida" }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("checkbox", { name: "Pocitos" }));
  expect(screen.getAllByRole("article")).toHaveLength(1);
});
