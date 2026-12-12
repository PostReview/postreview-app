import { useRouter } from "next/router";
import { trpc } from "src/utils/trpc";
import React from "react"
import { Autocomplete } from "./Autocomplete"
import SearchResultArticle from "./SearchResultArticle"
import { cleanCrossRefItem } from "../cleanCrossRefItem"
import SearchResultUser from "./SearchResultUser"

export default function EnterDOI(props) {
  const router = useRouter()
  const addArticleMutation = trpc.article.addArticle.useMutation()
  const utils = trpc.useUtils()

  async function handleArticleAdd(newArticle) {
    // Check if the article already exists in our database
    const existingArticle = await utils.article.getArticleByDoi.fetch(newArticle.doi)
    // If the article is already in there, go to the existing article
    if (existingArticle) router.push(`/articles/${existingArticle.id}`)

    // If the article is new, push to our database
    const addedArticle = await addArticleMutation.mutateAsync({
      authorString: newArticle.authors,
      ...newArticle,
    })
    // Go to the newly added article
    router.push(`/articles/${addedArticle.id}`)
  }

  // Debounce a promise-returning function so quick keystrokes only issue one request
  function createDebounce<T>(time: number) {
    let timerId: ReturnType<typeof setTimeout> | undefined
    return (fn: () => Promise<T>) =>
      new Promise<T>((resolve, reject) => {
        if (timerId) clearTimeout(timerId)
        timerId = setTimeout(() => {
          fn().then(resolve, reject)
        }, time)
      })
  }
  // Separate debouncers per source so one source cannot cancel the other
  const debouncedDatabaseSearch = createDebounce(300)
  const debouncedCrossrefSearch = createDebounce(300)

  return (
    <div className="m-1 flex max-w-7xl flex-grow flex-row items-center justify-end rounded-md">
      <Autocomplete
        placeholder="Search Title, Author, DOI"
        openOnFocus={false}
        getSources={(({ query }) => {
          // If the input is a DOI, return the specific paper
          // `https://api.crossref.org/works/${matchedDOI}`
          const matchedDOI = query?.match(/10.\d{4,9}\/[-._;()\/:A-Z0-9]+$/i)

          if (matchedDOI) {
            const doi = matchedDOI[0]!
            return fetch(
              `https://api.crossref.org/works/${encodeURIComponent(
                doi
              )}?mailto=info@postreview.org`
            )
              .then((response) => {
                if (!response.ok) {
                  throw new Error(`CrossRef lookup failed with ${response.status}`)
                }
                return response.json()
              })
              .then(({ message }) => {
                return [
                  {
                    sourceId: "doi",
                    onSelect() {
                      const currentItem = cleanCrossRefItem(message)
                      handleArticleAdd(currentItem)
                    },
                    getItems() {
                      return [{ item: undefined }]
                    },
                    templates: {
                      item() {
                        const currentItem = cleanCrossRefItem(message)
                        return <SearchResultArticle item={currentItem} components={undefined} />
                      },
                    },
                  },
                ]
              })
              .catch(() => [])
          }
          // If the input is not a DOI, query the CrossRef endpoint
          return [
            {
              // Look for papers already in our database
              sourceId: "products",
              async onSelect(params) {
                const { item } = params
                if (item.kind === "article") {
                  router.push(`/articles/${item.id}`)
                }
                if (item.kind === "user") {
                  router.push(`/profiles/${item.handle}`)
                }
              },
              getItems() {
                if (!query) return Promise.resolve([])
                return debouncedDatabaseSearch(() =>
                  Promise.all([
                    utils.search.searchArticles.fetch({ query }),
                    utils.search.searchUsers.fetch({ query }),
                  ]).then(([articles, users]) => [...articles, ...users])
                )
              },
              templates: {
                item({ item, components }) {
                  return <>
                    {item.kind === "article" && (
                      <SearchResultArticle item={item} components={components} />
                    )}

                    {item.kind === "user" && (
                      <SearchResultUser item={item} components={components} />
                    )}
                  </>;
                },
              },
            },
            {
              // Look for papers in CrossRef
              sourceId: "crossRef",
              onSelect(params) {
                const { item, setQuery } = params
                const currentItem = cleanCrossRefItem(item)
                handleArticleAdd(currentItem)
              },
              getItems() {
                return debouncedCrossrefSearch(() =>
                  fetch(
                    `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(
                      query
                    )}&select=title,author,published,DOI&rows=10&mailto=info@postreview.org`
                  )
                    .then((response) => response.json())
                    .then(({ message }) => {
                      // Filter out items
                      const filteredItems = message.items
                        // filter out items without titles (Ex. "vegetab" returning items without titles)
                        .filter((item) => item.title)
                        // filter out items without published dates
                        .filter((item) => item.published?.["date-parts"])
                      return filteredItems
                    })
                    .catch(() => [])
                )
              },
              getItemInputValue({ item }) {
                return item.description as string
              },
              templates: {
                item({ item, components }) {
                  const currentItem = cleanCrossRefItem(item)
                  return <SearchResultArticle item={currentItem} components={components} />
                },
              },
            },
          ];
        }) as any}
      />
    </div>
  );
}
