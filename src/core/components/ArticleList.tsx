import React, { useState } from "react"
import { trpc } from "src/utils/trpc"
import Article from "./Article"

const SORT_OPTIONS = [
  { value: "reviews", label: "Number of reviews" },
  { value: "score", label: "Review score" },
  { value: "date", label: "Date added" },
] as const

type SortOption = (typeof SORT_OPTIONS)[number]["value"]

export default function ArticleList(props) {
  const { questionCategory } = props
  const [sort, setSort] = useState<SortOption>("reviews")

  const { data: articles, isLoading } = trpc.search.getRankedArticles.useQuery({
    category: questionCategory,
    sort,
  })

  return (
    <div className="">
      <div className="mt-8 ml-4 flex flex-row">
        <span className="mx-2 text-gray-medium">Sort by</span>
        <select
          aria-label="Sort articles"
          className="bg-transparent text-white outline-none"
          value={sort}
          onChange={(event) => setSort(event.target.value as SortOption)}
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        {isLoading ? (
          <div className="mx-6 my-2 text-gray-medium">Loading articles…</div>
        ) : articles && articles.length > 0 ? (
          articles.map((article) => (
            <Article key={article.id} {...article} questionCategory={questionCategory} />
          ))
        ) : (
          <div className="mx-6 my-2 text-gray-medium">No reviews yet.</div>
        )}
      </div>
    </div>
  )
}
