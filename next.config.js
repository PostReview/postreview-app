/** @type {import('next').NextConfig} **/
const config = {
  env: {
    ALGOLIA_APP_ID: process.env.ALGOLIA_APP_ID,
    ALGOLIA_API_SEARCH_KEY: process.env.ALGOLIA_API_SEARCH_KEY,
    ALGOLIA_PREFIX: process.env.ALGOLIA_PREFIX,
    UPLOADCARE_PUBLIC_KEY: process.env.UPLOADCARE_PUBLIC_KEY,
  },

  images: {
    domains: ["ucarecdn.com", "lh3.googleusercontent.com"],
  },
}
module.exports = config
