import { render as defaultRender } from "@testing-library/react"
import { renderHook as defaultRenderHook } from "@testing-library/react-hooks"
import { SessionProvider } from "next-auth/react"
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime"
import type { NextRouter } from "next/router"

export * from "@testing-library/react"

export function render(
  ui: RenderUI,
  { wrapper, router, ...options }: RenderOptions = {}
) {
  if (!wrapper) {
    wrapper = ({ children }) => (
      <SessionProvider session={null}>
        <RouterContext.Provider value={{ ...mockRouter, ...router }}>
          {children}
        </RouterContext.Provider>
      </SessionProvider>
    )
  }
  return defaultRender(ui, { wrapper, ...options })
}

export function renderHook(
  hook: RenderHook,
  { wrapper, router, ...options }: RenderHookOptions = {}
) {
  if (!wrapper) {
    wrapper = ({ children }) => (
      <SessionProvider session={null}>
        <RouterContext.Provider value={{ ...mockRouter, ...router }}>
          {children}
        </RouterContext.Provider>
      </SessionProvider>
    )
  }
  return defaultRenderHook(hook, { wrapper, ...options })
}

export const mockRouter: NextRouter = {
  basePath: "",
  pathname: "/",
  route: "/",
  asPath: "/",
  query: {},
  isReady: true,
  forward: () => {},
  isLocaleDomain: false,
  isPreview: false,
  push: async (url: any) => true,
  replace: async (url: any) => true,
  reload: () => {},
  back: () => {},
  prefetch: async (url: any) => {},
  beforePopState: (cb: any) => {},
  events: {
    on: (event: any, cb: any) => {},
    off: (event: any, cb: any) => {},
    emit: (event: any, ...args: any) => {},
  },
  isFallback: false,
}

type DefaultParams = Parameters<typeof defaultRender>
type RenderUI = DefaultParams[0]
type RenderOptions = DefaultParams[1] & { router?: Partial<NextRouter> }

type DefaultHookParams = Parameters<typeof defaultRenderHook>
type RenderHook = DefaultHookParams[0]
type RenderHookOptions = DefaultHookParams[1] & {
  router?: Partial<NextRouter>
}
