export const getAppOrigin = () =>
  process.env.APP_ORIGIN ?? process.env.NEXTAUTH_URL ?? "http://localhost:3000"
