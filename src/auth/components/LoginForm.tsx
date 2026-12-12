import Link from "next/link";
import { signIn } from "next-auth/react";
import { LabeledTextField } from "src/core/components/LabeledTextField"
import { Form, FORM_ERROR } from "src/core/components/Form"
import { Login } from "src/auth/validations"

type LoginFormProps = {
  onSuccess?: () => void
}

export const LoginForm = (props: LoginFormProps) => {

  return (
    <div>
      <h1>Login</h1>

      <Form
        submitText="Login"
        schema={Login}
        initialValues={{ email: "", password: "" }}
        onSubmit={async (values) => {
          const result = await signIn("credentials", {
            email: values.email,
            password: values.password,
            redirect: false,
          })
          if (result?.ok) {
            props.onSuccess?.()
          } else {
            return {
              [FORM_ERROR]:
                result?.error === "CredentialsSignin"
                  ? "Sorry, those credentials are invalid"
                  : "Sorry, we had an unexpected error. Please try again. - " + (result?.error ?? "Unknown error"),
            }
          }
        }}
      >
        <LabeledTextField name="email" label="Email" placeholder="Email" />
        <LabeledTextField name="password" label="Password" placeholder="Password" type="password" />
        <div>
          <Link href={"/forgot-password"}>
            Forgot your password?
          </Link>
        </div>
      </Form>

      <div style={{ marginTop: "1rem" }}>
        Or <Link href={"/signup"}>Sign Up</Link>
      </div>
    </div>
  )
}

export default LoginForm
