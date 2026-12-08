import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderOptions } from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

export function createQueryWrapper(queryClient = createTestQueryClient()) {
  return function QueryTestProvider({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

type RenderWithQueryClientOptions = Omit<RenderOptions, "wrapper"> & {
  queryClient?: QueryClient;
};

export function renderWithQueryClient(
  ui: ReactElement,
  options: RenderWithQueryClientOptions = {},
) {
  const { queryClient = createTestQueryClient(), ...renderOptions } = options;

  return {
    ...render(ui, {
      ...renderOptions,
      wrapper: createQueryWrapper(queryClient),
    }),
    queryClient,
  };
}
