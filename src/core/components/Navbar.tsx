import { useSession } from "next-auth/react"
import { useRouter } from "next/router"
import React, { useState } from "react"
import { HeaderUserButton } from "./HeaderUserButton"
import EnterDOI from "./EnterDOI"
import { DrawerMenu } from "./DrawerMenu"
import { FaBars } from "react-icons/fa"

export default function Navbar(props) {
  const { hideSearch } = props
  const { data: session } = useSession()
  const router = useRouter()
  const isAtRoot = router.pathname === "/"
  const query = router.query

  const [open, setOpen] = useState(false)
  const toggleDrawer = () => {
    setOpen(!open)
  }

  return (
    <>
      <nav className="fixed z-50 flex h-16 w-full flex-row items-center bg-gradient-to-r from-gray-darkest to-gray-dark">
        <button
          onClick={() => toggleDrawer()}
          className={"top-4 left-4 mx-4 text-4xl text-gray-medium outline-white"}
        >
          <FaBars />
        </button>
        <div id="search-bar-container" className="flex flex-grow justify-center">
          {hideSearch ? undefined : session?.user?.id ? (
            <EnterDOI session={session} />
          ) : (
            (!isAtRoot || query.search) && <EnterDOI session={session} />
          )}
        </div>
        <div id="buttons-container" className="mx-1 flex flex-row">
          <HeaderUserButton />
        </div>
        <DrawerMenu open={open} setOpen={setOpen} />
      </nav>
      <div className="h-16 w-full" />
    </>
  )
}
