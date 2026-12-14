import { it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FilmSearch } from "../src/components/Search";
it("selects without spending an attempt", async () => {
  const submit = vi.fn();
  const user = userEvent.setup();
  render(<FilmSearch attempts={[]} submit={submit} />);
  await user.type(screen.getByRole("combobox"), "Мимино{Enter}");
  expect(submit).not.toHaveBeenCalled();
  await user.click(screen.getByText("Проверить"));
  expect(submit).toHaveBeenCalledWith("mimino");
});
