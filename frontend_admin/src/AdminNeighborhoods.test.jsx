import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import AdminNeighborhoods from "./AdminNeighborhoods.jsx";
import { request } from "../../frontend/src/api.js";
vi.mock("../../frontend/src/api.js", () => ({
  request: vi.fn().mockResolvedValue({}),
}));
it("permite agregar, editar y eliminar barrios con la sesión administrativa", async () => {
  const user = userEvent.setup();
  const onRefresh = vi.fn();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(
    <AdminNeighborhoods
      token="session"
      rows={[
        {
          id: "1",
          department: "Montevideo",
          city: "Montevideo",
          name: "Pocitos",
        },
      ]}
      onRefresh={onRefresh}
      open
    />,
  );
  await user.type(screen.getByLabelText("Departamento"), "Canelones");
  await user.type(screen.getByLabelText("Ciudad"), "La Paz");
  await user.type(screen.getByLabelText("Barrio"), "Centro");
  await user.click(screen.getByRole("button", { name: "Agregar barrio" }));
  expect(request).toHaveBeenCalledWith(
    "/api/admin/neighborhoods",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        department: "Canelones",
        city: "La Paz",
        name: "Centro",
      }),
    }),
  );
  await user.click(
    screen.getByRole("button", { name: "Editar Pocitos, Montevideo" }),
  );
  await user.clear(screen.getByLabelText("Barrio"));
  await user.type(screen.getByLabelText("Barrio"), "Pocitos Nuevo");
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(request).toHaveBeenCalledWith(
    "/api/admin/neighborhoods/1",
    expect.objectContaining({ method: "PUT" }),
  );
  await user.click(
    screen.getByRole("button", { name: "Eliminar Pocitos, Montevideo" }),
  );
  expect(request).toHaveBeenCalledWith(
    "/api/admin/neighborhoods/1",
    expect.objectContaining({ method: "DELETE" }),
  );
  expect(onRefresh).toHaveBeenCalledTimes(3);
});
