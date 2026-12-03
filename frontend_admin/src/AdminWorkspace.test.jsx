import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import AdminWorkspace from "./AdminWorkspace.jsx";

it("guarda la preferencia de correo desde Consultas", async () => {
  const fetchMock = vi.fn(async (url, options) => ({
    ok: true,
    json: async () =>
      url.endsWith("notification-settings")
        ? { enabled: options?.method === "PUT", configured: true }
        : [],
  }));
  vi.stubGlobal("fetch", fetchMock);
  render(<AdminWorkspace token="test-token" open />);
  const checkbox = await screen.findByRole("checkbox", {
    name: "Recibir nuevas consultas por correo",
  });
  expect(checkbox).not.toBeChecked();
  await userEvent.click(checkbox);
  await waitFor(() => expect(checkbox).toBeChecked());
  const update = fetchMock.mock.calls.find(
    ([url, options]) =>
      url.endsWith("notification-settings") && options?.method === "PUT",
  );
  expect(JSON.parse(update[1].body)).toEqual({ enabled: true });
  expect(update[1].headers.Authorization).toBe("Bearer test-token");
});
