import { Link } from "react-router-dom"
import { Field, Form } from "../components/Common"
import { authenticate } from "../services/api"

export default function Login() {
  return (
    <section className="panel stack">
      <h1>Welcome back</h1>
      <Form label="Log in" submit={(values) => authenticate("login", values)}>
        <Field name="identifier" label="Username or email" autoComplete="username" />
        <Field name="password" type="password" label="Password" autoComplete="current-password" />
      </Form>
      <p>
        New to Beyond64?{" "}
        <Link className="accent" to="/register">
          Create account
        </Link>
      </p>
    </section>
  )
}
