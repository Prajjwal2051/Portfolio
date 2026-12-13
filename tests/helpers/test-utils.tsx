import React from "react";
import { render, type RenderOptions } from "@testing-library/react";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";

export function renderWithProviders(
  ui: React.ReactElement,
  options?: Omit<RenderOptions, "wrapper"> & { route?: string }
) {
  const { route = "/", ...renderOptions } = options ?? {};

  function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <MemoryRouter initialEntries={[route]}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <TooltipProvider>{children}</TooltipProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
  }

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}

export function mockMatchMedia({
  prefersReducedMotion = false,
  isDesktop = true,
}: {
  prefersReducedMotion?: boolean;
  isDesktop?: boolean;
} = {}) {
  const listeners = new Map<string, Set<() => void>>();

  const mock = vi.fn().mockImplementation((query: string) => {
    let matches = false;
    if (query.includes("prefers-reduced-motion")) {
      matches = prefersReducedMotion;
    } else if (query.includes("min-width: 1024px")) {
      matches = isDesktop;
    }

    if (!listeners.has(query)) {
      listeners.set(query, new Set());
    }

    return {
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn((_event: string, cb: () => void) => {
        listeners.get(query)?.add(cb);
      }),
      removeEventListener: vi.fn((_event: string, cb: () => void) => {
        listeners.get(query)?.delete(cb);
      }),
      dispatchEvent: vi.fn(),
    };
  });

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: mock,
  });

  return { mock, listeners };
}

export function createJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
    headers: new Headers({ "content-type": "application/json" }),
  } as Response;
}
