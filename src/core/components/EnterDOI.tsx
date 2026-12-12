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

  // Prepare debounce to wait before querying CrossRef
  function debouncePromise(fn, time) {
    let timerId = undefined
    return function debounced(...args) {
      if (timerId) {
        clearTimeout(timerId)
      }

      return new Promise((resolve) => {
        timerId = setTimeout(() => resolve(fn(...args)), time) as any
      })
    }
  }
  const debounced = debouncePromise((items) => Promise.resolve(items), 100)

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
            return fetch(
              `https://api.crossref.org/works/${encodeURIComponent(
                matchedDOI
              )}&mailto=info@postreview.org`
            )
              .then((response) => response.json())
              .then(({ message }) => {
                return [
                  {
                    sourceId: "undefined",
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
                return debounced(() =>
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
                return debounced(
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
