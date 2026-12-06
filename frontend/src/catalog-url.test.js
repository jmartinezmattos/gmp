import { expect, it } from "vitest";
import { catalogUrl, readCatalogUrl, defaults } from "./catalog-url.js";

it("normaliza parámetros inválidos, limita texto y rechaza referencias malformadas", () => {
  const state = readCatalogUrl(
    "?operation=Eliminar&beds=-1&sort=random&propiedad=javascript%3Aalert(1)&query=" +
      "a".repeat(300),
  );
  expect(state.operation).toBe("Todas");
  expect(state.beds).toBe("Todos");
  expect(state.sort).toBe("destacadas");
  expect(state.property).toBe("");
  expect(state.query).toHaveLength(160);
  expect(catalogUrl(defaults)).toBe("/");
  expect(
    readCatalogUrl(
      catalogUrl({ ...defaults, query: "La Paz & Centro" }, "189CAQ").split(
        "?",
      )[1],
    ),
  ).toMatchObject({ query: "La Paz & Centro", property: "189CAQ" });
});

it("ignora filtros avanzados en enlaces anteriores", () => {
  expect(
    readCatalogUrl("?operation=Venta&beds=2&currency=USD&minPrice=100"),
  ).toMatchObject({
    operation: "Venta",
    beds: "Todos",
    currency: "Todas",
    minPrice: "",
  });
});
