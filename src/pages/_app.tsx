import router from "next/router"
import type { AppProps } from "next/app"
import { SessionProvider } from "next-auth/react"
import React from "react"

import "@algolia/autocomplete-theme-classic"
import "src/core/styles/index.css"
import { ThemeProvider, createTheme } from "@mui/material/styles"
import { trpc } from "src/utils/trpc"

const theme = createTheme({
  typography: {
    fontFamily: ["Fira Sans", "Roboto", '"Helvetica Neue"', "Arial", "sans-serif"].join(","),
  },
})

function App({ Component, pageProps: { session, ...pageProps } }: AppProps) {
  const getLayout = (Component as any).getLayout || ((page: React.ReactNode) => page)

  return (
    <SessionProvider session={session}>
      <ThemeProvider theme={theme}>
        <ErrorBoundary>
          {getLayout(<Component {...pageProps} />)}
        </ErrorBoundary>
      </ThemeProvider>
    </SessionProvider>
  )
}

export default trpc.withTRPC(App)

type ErrorBoundaryProps = { children: React.ReactNode }
type ErrorBoundaryState = { hasError: boolean; error?: Error }

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-white dark:bg-gray-darkest">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-darkest dark:text-white">Something went wrong</h1>
            <p className="mt-4 text-gray-medium">{this.state.error?.message}</p>
            <button
              className="mt-6 rounded-lg bg-green px-4 py-2 text-white"
              onClick={() => {
                this.setState({ hasError: false, error: undefined })
                router.push("/")
              }}
            >
              Go home
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
