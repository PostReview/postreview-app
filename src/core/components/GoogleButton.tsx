import Image from "next/image";
import { signIn } from "next-auth/react";
import React from "react"
import googleLogoSignIn from "public/google-custom-sign-in.png"
import googleLogoSignUp from "public/google-custom-sign-up.png"

export default function GoogleButton(props = { type: "sign-in" } as { type?: string }) {
  const { type } = props

  const googleLogo =
    type === "sign-in" ? googleLogoSignIn : type === "sign-up" ? googleLogoSignUp : googleLogoSignIn

  return (
    <>
      <button onClick={() => signIn("google")} data-splitbee-event={type === "sign-up" ? "Sign up" : "Sign in"}>
        <Image src={googleLogo} alt="Sign-in with Google" height={106 / 2} width={374 / 2} />
      </button>
    </>
  )
}
