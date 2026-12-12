import { getImageProps, type StaticImageData } from "next/image"

type ThemedImageProps = {
  light: StaticImageData
  dark: StaticImageData
  alt: string
  sizes: string
  className?: string
  priority?: boolean
  width?: number
  height?: number
}

// Uses a native <picture> element so the browser picks the light or dark image
// from the user's colour-scheme preference without downloading both.
export const ThemedImage = ({
  light,
  dark,
  alt,
  sizes,
  className,
  priority,
  width,
  height,
}: ThemedImageProps) => {
  const common = {
    alt,
    sizes,
    className,
    priority,
    width,
    height,
    ...(priority ? { fetchPriority: "high" as const } : {}),
  }
  const {
    props: { srcSet: darkSrcSet },
  } = getImageProps({ ...common, src: dark })
  const {
    props: { srcSet: lightSrcSet, ...lightProps },
  } = getImageProps({ ...common, src: light })

  return (
    <picture>
      <source media="(prefers-color-scheme: dark)" srcSet={darkSrcSet} sizes={sizes} />
      <img {...lightProps} srcSet={lightSrcSet} alt={alt} />
    </picture>
  )
}
