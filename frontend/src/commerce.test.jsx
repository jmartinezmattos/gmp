import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import LeadForm from "./LeadForm.jsx";
import { defaults, readCatalogUrl, catalogUrl } from "./catalog-url.js";
import {
  filterProperties,
  filterError,
  propertyPath,
  readRoute,
} from "./property-utils.js";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn());
});

it("combina presupuesto por moneda, referencia y atributos sin convertir desconocidos en cero", () => {
  const rows = [
    {
      id: "one",
      reference: "GMP-001",
      published: true,
      title: "Casa",
      location: "La Paz, Canelones",
      operation: "Venta",
      kind: "Casa",
      currency: "USD",
      price: 90000,
      bedrooms: 2,
      bathrooms: 1,
      area: 80,
      garage: null,
    },
    {
      id: "two",
      published: true,
      title: "Apartamento",
      location: "La Paz, Canelones",
      operation: "Alquiler",
      kind: "Apartamento",
      currency: "UYU",
      price: 25000,
      bedrooms: 2,
      bathrooms: 1,
      area: 50,
      garage: 1,
    },
  ];
  expect(
    filterProperties(rows, {
      ...defaults,
      currency: "USD",
      maxPrice: "100000",
      query: "gmp-001",
    }),
  ).toHaveLength(1);
  expect(
    filterProperties(rows, { ...defaults, currency: "USD", garage: "si" }),
  ).toHaveLength(0);
  expect(filterError({ ...defaults, minPrice: "100" })).toContain("moneda");
  expect(
    filterError({
      ...defaults,
      currency: "USD",
      minPrice: "200",
      maxPrice: "100",
    }),
  ).toContain("superar");
  expect(
    readCatalogUrl(
      catalogUrl({ ...defaults, currency: "USD", maxPrice: "100000" }).slice(1),
    ),
  ).toMatchObject({ currency: "USD", maxPrice: "100000" });
  expect(readCatalogUrl("?minPrice=-1&maxPrice=NaN").minPrice).toBe("");
  expect(propertyPath(rows[0])).toBe("/propiedades/GMP-001/casa");
  expect(readRoute("/propiedades/GMP-001/casa")).toEqual({
    type: "property",
    key: "GMP-001",
  });
});

it("no informa recepción hasta persistir y reutiliza el identificador al reintentar", async () => {
  const user = userEvent.setup();
  fetch.mockRejectedValueOnce(new Error("Sin conexión")).mockResolvedValue({
    ok: true,
    json: async () => ({ received: true, id: "receipt-test" }),
  });
  render(<LeadForm intent="owner" config={{ leadsEnabled: true }} />);
  await user.type(screen.getByLabelText("Tu nombre"), "Prueba local");
  await user.type(screen.getByLabelText("Tu teléfono"), "094000000");
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Enviar consulta" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Sin conexión");
  expect(screen.queryByText("Recibimos tu solicitud")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Enviar consulta" }));
  await screen.findByText("Recibimos tu solicitud");
  expect(JSON.parse(fetch.mock.calls[0][1].body).id).toBe(
    JSON.parse(fetch.mock.calls[1][1].body).id,
  );
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({
    contactKind: "phone",
    intent: "owner",
    consent: true,
  });
});
