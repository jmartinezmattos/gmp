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
import AdminApp from "./AdminApp.jsx";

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

async function openAdmin() {
  history.replaceState({}, "", "/admin");
  const user = userEvent.setup();
  render(<AdminApp />);
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
  await user.type(screen.getByLabelText("Usuario"), "gmp");
  await user.type(screen.getByLabelText("Contraseña"), "test-admin-password");
  await user.click(screen.getByRole("button", { name: "Ingresar" }));
  await screen.findByRole("button", { name: "Nueva propiedad" });
  return user;
}

it("guarda el orden de las publicaciones desde el panel", async () => {
  const user = await openAdmin();
  expect(
    screen.queryByRole("button", { name: "Guardar nuevo orden" }),
  ).not.toBeInTheDocument();
  expect(
    within(
      screen.getByText(samples[1].title).closest("article"),
    ).getByLabelText("Posición 2"),
  ).toHaveTextContent("2");
  await user.click(
    screen.getByRole("button", {
      name: "Subir Proyecto nuevo en Pocitos en el catálogo",
    }),
  );
  expect(
    vi
      .mocked(fetch)
      .mock.calls.some(([url]) => url === "/api/admin/property-order"),
  ).toBe(false);
  expect(
    within(
      screen.getByText(samples[1].title).closest("article"),
    ).getByLabelText("Posición 1"),
  ).toHaveTextContent("1");
  await user.click(screen.getByRole("button", { name: "Guardar nuevo orden" }));
  await screen.findByText("Orden guardado en el catálogo.");
  expect(
    screen.queryByRole("button", { name: "Guardar nuevo orden" }),
  ).not.toBeInTheDocument();
  const request = vi
    .mocked(fetch)
    .mock.calls.find(([url]) => url === "/api/admin/property-order");
  expect(JSON.parse(request[1].body)).toEqual({ ids: ["b", "a", "c"] });
  const titles = screen.getAllByRole("heading", { level: 3 });
  expect(titles.map((title) => title.textContent)).toEqual(
    samples
      .map((p) => p.title)
      .toSpliced(0, 2, samples[1].title, samples[0].title),
  );
});

it("permite arrastrar una publicación y guardar su nueva posición", async () => {
  const user = await openAdmin();
  const handle = screen.getByRole("button", {
    name: "Arrastrar Casa luminosa en Pocitos para ordenar",
  });
  const target = screen
    .getByText("Tierra para nuevo desarrollo")
    .closest("article");
  const dataTransfer = { setData: vi.fn(), effectAllowed: "", dropEffect: "" };
  fireEvent.dragStart(handle, { dataTransfer });
  fireEvent.dragOver(target, { dataTransfer });
  expect(target).toHaveClass("property-drop-target");
  fireEvent.drop(target, { dataTransfer });
  await user.click(screen.getByRole("button", { name: "Guardar nuevo orden" }));
  await screen.findByText("Orden guardado en el catálogo.");
  const request = vi
    .mocked(fetch)
    .mock.calls.find(([url]) => url === "/api/admin/property-order");
  expect(JSON.parse(request[1].body)).toEqual({ ids: ["b", "c", "a"] });
});

it("oculta el botón si se restablece el orden original sin guardar", async () => {
  const user = await openAdmin();
  await user.click(
    screen.getByRole("button", {
      name: "Subir Proyecto nuevo en Pocitos en el catálogo",
    }),
  );
  expect(
    screen.getByRole("button", { name: "Guardar nuevo orden" }),
  ).toBeVisible();
  await user.click(
    screen.getByRole("button", {
      name: "Bajar Proyecto nuevo en Pocitos en el catálogo",
    }),
  );
  expect(
    screen.queryByRole("button", { name: "Guardar nuevo orden" }),
  ).not.toBeInTheDocument();
  expect(
    vi
      .mocked(fetch)
      .mock.calls.some(([url]) => url === "/api/admin/property-order"),
  ).toBe(false);
});

it("conserva el orden pendiente si falla el guardado", async () => {
  const user = await openAdmin();
  await user.click(
    screen.getByRole("button", {
      name: "Subir Proyecto nuevo en Pocitos en el catálogo",
    }),
  );
  vi.mocked(fetch).mockResolvedValueOnce({
    ok: false,
    status: 409,
    json: async () => ({
      detail: "La lista cambió. Actualizá la página e intentá nuevamente.",
    }),
  });
  await user.click(screen.getByRole("button", { name: "Guardar nuevo orden" }));
  expect(
    await screen.findByText(
      "La lista cambió. Actualizá la página e intentá nuevamente.",
    ),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Guardar nuevo orden" }),
  ).toBeVisible();
  expect(
    within(
      screen.getByText(samples[1].title).closest("article"),
    ).getByLabelText("Posición 1"),
  ).toBeVisible();
});

it("desplaza la página al arrastrar cerca del borde y se detiene al soltar", async () => {
  await openAdmin();
  let nextFrame;
  const frame = vi
    .spyOn(window, "requestAnimationFrame")
    .mockImplementation((callback) => {
      nextFrame = callback;
      return 42;
    });
  const cancel = vi
    .spyOn(window, "cancelAnimationFrame")
    .mockImplementation(() => {});
  const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
  const handle = screen.getByRole("button", {
    name: "Arrastrar Casa luminosa en Pocitos para ordenar",
  });
  const target = screen
    .getByText("Tierra para nuevo desarrollo")
    .closest("article");
  Object.defineProperty(document, "elementFromPoint", {
    configurable: true,
    value: vi.fn(() => target),
  });
  fireEvent.touchStart(handle, {
    changedTouches: [{ clientX: 10, clientY: 1 }],
  });
  fireEvent.touchMove(handle, {
    changedTouches: [{ clientX: 10, clientY: 1 }],
  });
  expect(frame).toHaveBeenCalled();
  nextFrame();
  expect(scroll).toHaveBeenCalledWith(0, expect.any(Number));
  expect(scroll.mock.calls[0][1]).toBeLessThan(0);
  fireEvent.touchMove(handle, {
    changedTouches: [{ clientX: 10, clientY: window.innerHeight - 1 }],
  });
  nextFrame();
  expect(scroll.mock.calls.at(-1)[1]).toBeGreaterThan(0);
  fireEvent.touchCancel(handle);
  expect(cancel).toHaveBeenCalledWith(42);
});

it("permite soltar una publicación con un gesto táctil", async () => {
  const user = await openAdmin();
  const handle = screen.getByRole("button", {
    name: "Arrastrar Casa luminosa en Pocitos para ordenar",
  });
  const target = screen
    .getByText("Tierra para nuevo desarrollo")
    .closest("article");
  Object.defineProperty(document, "elementFromPoint", {
    configurable: true,
    value: vi.fn(() => target),
  });
  fireEvent.touchStart(handle, {
    changedTouches: [{ clientX: 10, clientY: 10 }],
  });
  fireEvent.touchMove(handle, {
    changedTouches: [{ clientX: 10, clientY: 30 }],
  });
  expect(target).toHaveClass("property-drop-target");
  fireEvent.touchEnd(handle, {
    changedTouches: [{ clientX: 10, clientY: 30 }],
  });
  await user.click(screen.getByRole("button", { name: "Guardar nuevo orden" }));
  await screen.findByText("Orden guardado en el catálogo.");
  const request = vi
    .mocked(fetch)
    .mock.calls.find(([url]) => url === "/api/admin/property-order");
  expect(JSON.parse(request[1].body)).toEqual({ ids: ["b", "c", "a"] });
});

it("rechaza credenciales administrativas inválidas sin revelar el panel", async () => {
  history.replaceState({}, "", "/admin");
  const user = userEvent.setup();
  render(<AdminApp />);
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Volver al sitio" })).toHaveAttribute(
    "href",
    "https://www.gmp.uy",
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
  render(<AdminApp />);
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
  render(<AdminApp />);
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
