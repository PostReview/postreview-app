import { hash as secureHash, verify as secureVerify, VALID, VALID_NEEDS_REHASH } from "src/server/secure-password"

export const hashPassword = async (password: string) => {
  return await secureHash(password)
}

export const verifyPassword = async (hashedPassword: string | null, password: string | null) => {
  if (!hashedPassword || !password) {
    throw new Error("Invalid credentials")
  }
  return await secureVerify(hashedPassword, password)
}

export async function generateCode(secret: string) {
  return await hashPassword(secret)
}

export async function verifyCode(code: string, secret: string | null) {
  try {
    const result = await verifyPassword(code, secret)
    return [VALID, VALID_NEEDS_REHASH].includes(result)
  } catch (error) {
    return false
  }
}
