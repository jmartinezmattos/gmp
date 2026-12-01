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
  await user.selectOptions(
    screen.getByRole("combobox", { name: "Tipo de propiedad" }),
    "Apartamento",
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
  await user.click(panelToggle);
  expect(panelToggle).toHaveAttribute("aria-expanded", "true");
  await user.selectOptions(screen.getByLabelText("Ubicación"), "Pocitos");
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
  await user.click(screen.getByRole("button", { name: "Buscar" }));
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

it("rechaza credenciales administrativas inválidas sin revelar el panel", async () => {
  history.replaceState({}, "", "/admin");
  const user = userEvent.setup();
  render(<App />);
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Volver al sitio" })).toHaveAttribute(
    "href",
    "/",
  );
  expect(fetch).not.toHaveBeenCalled();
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
  const neighborhoodsButton = await screen.findByRole("button", {
    name: "Administrar barrios",
  });
  expect(
    within(screen.getByRole("banner")).getByRole("button", {
      name: "Consultas",
    }),
  ).toBeInTheDocument();
  await user.click(neighborhoodsButton);
  expect(
    screen.getByRole("heading", { name: "Administrar barrios" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Nueva propiedad" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Editar Casa luminosa en Pocitos" }),
  ).not.toBeInTheDocument();
  await user.click(
    screen.getByRole("button", { name: "Administrar propiedades" }),
  );
  await user.click(
    await screen.findByRole("button", { name: "Nueva propiedad" }),
  );
  const dialog = screen.getByRole("dialog", { name: "Nueva propiedad" });
  await user.selectOptions(within(dialog).getByLabelText("Barrio"), "pocitos");
  for (const [label, value] of [
    ["Título", "Nueva casa de prueba"],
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
  expect(
    within(dialog).getByLabelText("Publicar en el catálogo"),
  ).not.toBeChecked();
  await user.click(within(dialog).getByLabelText("Publicar en el catálogo"));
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
      "1 de 1 fotos subidas. Guardá la propiedad para aplicar los cambios.",
    ),
  ).toBeVisible();
  expect(
    screen.getByLabelText("URL HTTPS de la foto o ruta de foto subida"),
  ).toHaveValue(samples[0].image);
  await waitFor(() =>
    expect(screen.getByAltText("Foto 2 de la propiedad")).toHaveAttribute(
      "src",
      "blob:private-test-photo",
    ),
  );
  const previewCall = fetch.mock.calls.find(
    ([url]) => url === "/api/images/test-image.jpg",
  );
  expect(previewCall[1].headers.Authorization).toBe(
    "Bearer test-session-token",
  );
  const call = fetch.mock.calls.find(([url]) => url === "/api/admin/images");
  expect(call[1].body).toBeInstanceOf(FormData);
});

async function openAdmin() {
  history.replaceState({}, "", "/admin");
  const user = userEvent.setup();
  render(<App />);
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
  await user.type(screen.getByLabelText("Usuario"), "gmp");
  await user.type(screen.getByLabelText("Contraseña"), "test-admin-password");
  await user.click(screen.getByRole("button", { name: "Ingresar" }));
  await screen.findByRole("button", { name: "Nueva propiedad" });
  return user;
}

it("confirma el borrado, permite cancelar con retorno de foco y elimina solo la propiedad elegida", async () => {
  const user = await openAdmin();
  const remove = screen.getByRole("button", {
    name: `Eliminar ${samples[0].title}`,
  });
  await user.click(remove);
  let dialog = screen.getByRole("dialog", { name: "Eliminar propiedad" });
  expect(within(dialog).getByText(samples[0].title)).toBeVisible();
  expect(
    within(dialog).getByRole("button", { name: "Cancelar" }),
  ).toHaveFocus();
  await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
  expect(remove).toHaveFocus();
  await user.click(remove);
  dialog = screen.getByRole("dialog", { name: "Eliminar propiedad" });
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(remove).toHaveFocus();
  expect(
    fetch.mock.calls.some(([, options]) => options?.method === "DELETE"),
  ).toBe(false);
  await user.click(remove);
  fetch.mockResolvedValueOnce({ ok: true, status: 204 });
  await user.click(
    screen.getByRole("button", { name: "Eliminar propiedad", exact: true }),
  );
  await screen.findByText("Propiedad eliminada correctamente.");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: `Editar ${samples[0].title}` }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: `Editar ${samples[1].title}` }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Nueva propiedad" })).toHaveFocus();
  expect(
    fetch.mock.calls.find(([, options]) => options?.method === "DELETE"),
  ).toEqual([
    "/api/admin/properties/a",
    {
      method: "DELETE",
      headers: { Authorization: "Bearer test-session-token" },
    },
  ]);
});

it("conserva la propiedad y muestra el error dentro de la confirmación si el borrado falla", async () => {
  const user = await openAdmin();
  await user.click(
    screen.getByRole("button", { name: `Eliminar ${samples[0].title}` }),
  );
  fetch.mockResolvedValueOnce({
    ok: false,
    status: 503,
    json: async () => ({ detail: "No se pudo eliminar" }),
  });
  await user.click(
    screen.getByRole("button", { name: "Eliminar propiedad", exact: true }),
  );
  const dialog = screen.getByRole("dialog", { name: "Eliminar propiedad" });
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "No se pudo eliminar",
  );
  await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
  expect(
    screen.getByRole("button", { name: `Editar ${samples[0].title}` }),
  ).toBeVisible();
});

it("sube varias fotos, conserva las subidas si alguna falla y guarda la galería y la nueva portada", async () => {
  const user = await openAdmin();
  await user.click(
    screen.getByRole("button", { name: `Editar ${samples[0].title}` }),
  );
  fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ url: "/api/images/first.jpg" }),
  });
  fetch.mockResolvedValueOnce({
    ok: false,
    status: 413,
    json: async () => ({ detail: "Imagen demasiado grande" }),
  });
  fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ url: "/api/images/third.jpg" }),
  });
  const input = screen.getByLabelText(/Subir fotos/);
  const files = ["first", "second", "third"].map(
    (name) => new File(["photo"], `${name}.png`, { type: "image/png" }),
  );
  await user.upload(input, files);
  expect(await screen.findByText(/2 de 3 fotos subidas/)).toHaveTextContent(
    "second.png",
  );
  expect(screen.getByText(/2 de 3 fotos subidas/)).toHaveTextContent(
    "Imagen demasiado grande",
  );
  expect(screen.getAllByRole("button", { name: /^Quitar foto/ })).toHaveLength(
    3,
  );
  const uploads = fetch.mock.calls.filter(
    ([url]) => url === "/api/admin/images",
  );
  expect(uploads.map(([, options]) => options.body.get("file").name)).toEqual(
    files.map((file) => file.name),
  );
  expect(
    uploads.every(
      ([, options]) =>
        options.headers.Authorization === "Bearer test-session-token",
    ),
  ).toBe(true);
  await user.click(
    screen.getByRole("button", { name: "Quitar foto 1", exact: true }),
  );
  expect(
    screen.getByLabelText("URL HTTPS de la foto o ruta de foto subida"),
  ).toHaveValue("/api/images/first.jpg");
  await user.click(
    screen.getByRole("button", { name: "Usar como portada la foto 2" }),
  );
  await user.click(screen.getByRole("button", { name: "Guardar propiedad" }));
  await screen.findByText("Propiedad guardada correctamente.");
  const saved = fetch.mock.calls.find(
    ([, options]) => options?.method === "PUT",
  );
  expect(JSON.parse(saved[1].body)).toMatchObject({
    image: "/api/images/third.jpg",
    images: ["/api/images/third.jpg", "/api/images/first.jpg"],
    title: samples[0].title,
  });
});

it("permite quitar la última foto, exige una antes de guardar y descarta los cambios al cerrar", async () => {
  const user = await openAdmin();
  await user.click(
    screen.getByRole("button", { name: `Editar ${samples[0].title}` }),
  );
  await user.click(
    screen.getByRole("button", { name: "Quitar foto 1", exact: true }),
  );
  expect(
    screen.getByText("Agregá al menos una foto antes de guardar."),
  ).toBeVisible();
  const input = screen.getByLabelText(
    "URL HTTPS de la foto o ruta de foto subida",
  );
  expect(input).toHaveValue("");
  await user.click(screen.getByRole("button", { name: "Guardar propiedad" }));
  expect(input).toBeInvalid();
  expect(
    fetch.mock.calls.some(([, options]) => options?.method === "PUT"),
  ).toBe(false);
  await user.click(screen.getByRole("button", { name: "Cerrar" }));
  const discard = screen.getByRole("dialog", { name: "Descartar cambios" });
  await user.click(
    within(discard).getByRole("button", { name: "Descartar cambios" }),
  );
  await user.click(
    screen.getByRole("button", { name: `Editar ${samples[0].title}` }),
  );
  expect(
    screen.getByLabelText("URL HTTPS de la foto o ruta de foto subida"),
  ).toHaveValue(samples[0].image);
  expect(screen.getByAltText("Foto 1 de la propiedad")).toHaveAttribute(
    "src",
    samples[0].image,
  );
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
    screen.getByRole("button", { name: "Quitar filtro de dormitorios" }),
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

it("impide que una respuesta privada pendiente reabra la sesión después de cerrarla", async () => {
  const user = await openAdmin();
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  await user.click(
    screen.getByRole("button", { name: `Editar ${samples[0].title}` }),
  );
  // The save completes, but its private catalog refresh returns after logout.
  fetch.mockReset();
  fetch.mockResolvedValueOnce({ ok: true, json: async () => ({}) });
  fetch.mockImplementationOnce(() => pending);
  fetch.mockResolvedValue({
    ok: true,
    json: async () => structuredClone(samples),
  });
  await user.click(screen.getByRole("button", { name: "Guardar propiedad" }));
  await screen.findByText("Propiedad guardada correctamente.");
  await user.click(screen.getByRole("button", { name: "Cerrar sesión" }));
  finish({ ok: true, json: async () => structuredClone(samples) });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Ingresar" }),
    ).toBeInTheDocument(),
  );
  expect(
    screen.queryByRole("button", { name: "Nueva propiedad" }),
  ).not.toBeInTheDocument();
});

it("permite seguir editando después de cancelar el descarte y guardar el nuevo orden de fotos", async () => {
  const user = await openAdmin();
  await user.click(
    screen.getByRole("button", { name: `Editar ${samples[0].title}` }),
  );
  fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ url: "/api/images/new.jpg" }),
  });
  await user.upload(
    screen.getByLabelText(/Subir fotos/),
    new File(["photo"], "new.png", { type: "image/png" }),
  );
  await screen.findByText(/1 de 1 fotos subidas/);
  await user.click(screen.getByRole("button", { name: "Mover foto 2 antes" }));
  await user.click(screen.getByRole("button", { name: "Cerrar" }));
  const discard = screen.getByRole("dialog", { name: "Descartar cambios" });
  await user.click(
    within(discard).getByRole("button", { name: "Seguir editando" }),
  );
  expect(
    screen.getByLabelText("URL HTTPS de la foto o ruta de foto subida"),
  ).toHaveValue("/api/images/new.jpg");
  await user.click(screen.getByRole("button", { name: "Guardar propiedad" }));
  await screen.findByText("Propiedad guardada correctamente.");
  const saved = fetch.mock.calls.find(
    ([, options]) => options?.method === "PUT",
  );
  expect(JSON.parse(saved[1].body).images).toEqual([
    "/api/images/new.jpg",
    samples[0].image,
  ]);
});

it("rechaza archivos que exceden el límite antes de subirlos", async () => {
  const user = await openAdmin();
  await user.click(
    screen.getByRole("button", { name: `Editar ${samples[0].title}` }),
  );
  const file = new File([new Uint8Array(4 * 1024 * 1024 + 1)], "large.png", {
    type: "image/png",
  });
  await user.upload(screen.getByLabelText(/Subir fotos/), file);
  expect(await screen.findByText(/Revisá «large.png»/)).toBeVisible();
  expect(fetch.mock.calls.some(([url]) => url === "/api/admin/images")).toBe(
    false,
  );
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
    screen.getByRole("heading", { name: "¿Pensando en vender o alquilar?" }),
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
