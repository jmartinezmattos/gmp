import React, { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import AdminLocationEditor from "./AdminLocationEditor.jsx";

it("completa la ciudad y el departamento y permite elegir qué mostrar", async () => {
  const user = userEvent.setup();
  function Example() {
    const [form, setForm] = useState({ location: "" });
    return (
      <AdminLocationEditor
        form={form}
        onChange={setForm}
        neighborhoods={[
          {
            id: "p",
            department: "Montevideo",
            city: "Montevideo",
            name: "Pocitos",
          },
        ]}
      />
    );
  }
  render(<Example />);
  await user.selectOptions(screen.getByLabelText("Barrio"), "p");
  expect(screen.getByLabelText("Departamento")).toHaveValue("Montevideo");
  expect(screen.getByLabelText("Ciudad")).toHaveValue("Montevideo");
  expect(
    screen.getByText("Texto visible: Montevideo, Pocitos"),
  ).toBeInTheDocument();
  await user.click(screen.getByLabelText("Mostrar ciudad"));
  expect(screen.getByText("Texto visible: Pocitos")).toBeInTheDocument();
  await user.click(screen.getByLabelText("Mostrar departamento"));
  expect(
    screen.getByText("Texto visible: Pocitos, Montevideo"),
  ).toBeInTheDocument();
});
