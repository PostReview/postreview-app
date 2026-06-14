import router, { Router } from "next/router"
import { useQueryErrorResetBoundary } from "@blitzjs/rpc"

import {
  AppProps,
  ErrorBoundary,
  ErrorComponent as DefaultErrorComponent,
  ErrorFallbackProps,
  ErrorComponent,
} from "@blitzjs/next"

// Load algolia theme first then customize it in the css file
import "@algolia/autocomplete-theme-classic"
import "src/core/styles/index.css"
import { ThemeProvider, createTheme } from "@mui/material/styles"
import { AuthenticationError, AuthorizationError } from "blitz"
import { withBlitz } from "src/blitz-client"

function App({ Component, pageProps }: AppProps) {
  const getLayout = Component.getLayout || ((page) => page)
  // Specify typeface fonts for the MUI components
  const theme = createTheme({
    typography: {
      fontFamily: ["Fira Sans", "Roboto", '"Helvetica Neue"', "Arial", "sans-serif"].join(","),
    },
  })
  return (
    <ThemeProvider theme={theme}>
      <ErrorBoundary
        FallbackComponent={RootErrorFallback}
        onReset={useQueryErrorResetBoundary().reset}
      >
        {getLayout(<Component {...pageProps} />)}
      </ErrorBoundary>
    </ThemeProvider>
  )
}

export default withBlitz(App)

function RootErrorFallback({ error, resetErrorBoundary }: ErrorFallbackProps) {
  if (error instanceof AuthenticationError) {
    router.push("/login")
    resetErrorBoundary()
    return null
  } else if (error instanceof AuthorizationError) {
    return (
      <ErrorComponent
        statusCode={error.statusCode}
        title="Sorry, you are not authorized to access this"
      />
    )
  } else {
    return (
      <ErrorComponent statusCode={error.statusCode || 400} title={error.message || error.name} />
    )
  }
}
