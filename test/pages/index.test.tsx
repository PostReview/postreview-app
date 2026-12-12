import { render } from "test/utils"

import Home from "src/pages"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"

jest.mock("src/core/hooks/useCurrentUser")
const mockUseCurrentUser = useCurrentUser as jest.MockedFunction<typeof useCurrentUser>

test.skip("renders site title", () => {
  mockUseCurrentUser.mockReturnValue({
    id: 1,
    displayName: "Test User",
    handle: "test_user",
    email: "user@email.com",
    pronoun: "she/her",
    icon: "",
    aboutMe: "",
    role: "USER",
    emailIsVerified: true,
    website: "https://postreview.org",
    isOnboarded: true,
  })

  const { getByText } = render(<Home />)
  const linkElement = getByText(/All Reviews/i)
  expect(linkElement).toBeInTheDocument()
})
