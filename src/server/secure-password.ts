import SecurePasswordLib from "secure-password"

const SP = () => new SecurePasswordLib()

export const hash = async (password: string): Promise<string> => {
  if (!password) {
    throw new Error("Password is required")
  }
  const hashedBuffer = await SP().hash(Buffer.from(password))
  return hashedBuffer.toString("base64")
}

export const verify = async (
  hashedPassword: string | null,
  password: string
): Promise<symbol> => {
  if (!hashedPassword || !password) {
    throw new Error("Invalid credentials")
  }
  try {
    const result = await SP().verify(
      Buffer.from(password),
      Buffer.from(hashedPassword, "base64")
    )
    if (result === SecurePasswordLib.VALID || result === SecurePasswordLib.VALID_NEEDS_REHASH) {
      return result
    }
    throw new Error("Invalid credentials")
  } catch (error) {
    throw new Error("Invalid credentials")
  }
}

export const VALID = SecurePasswordLib.VALID
export const VALID_NEEDS_REHASH = SecurePasswordLib.VALID_NEEDS_REHASH
