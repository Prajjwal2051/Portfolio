import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { getStrictContext } from "@/lib/get-strict-context";

describe("getStrictContext", () => {
  it("provides and consumes typed context values inside Provider", () => {
    const [Provider, useCounter] = getStrictContext<{ count: number }>("Counter");

    function Consumer() {
      const { count } = useCounter();
      return <span data-testid="val">{count}</span>;
    }

    render(
      <Provider value={{ count: 42 }}>
        <Consumer />
      </Provider>
    );

    expect(screen.getByTestId("val")).toHaveTextContent("42");
  });

  it("throws a named error when used outside Provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const [, useStrict] = getStrictContext<string>("ThemeContext");

    function BrokenConsumer() {
      useStrict();
      return null;
    }

    expect(() => render(<BrokenConsumer />)).toThrow(
      "useContext must be used within ThemeContext"
    );
    spy.mockRestore();
  });

  it("uses fallback message when context name is omitted", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const [, useStrict] = getStrictContext<string>();

    function BrokenConsumer() {
      useStrict();
      return null;
    }

    expect(() => render(<BrokenConsumer />)).toThrow(
      "useContext must be used within a Provider"
    );
    spy.mockRestore();
  });
});
