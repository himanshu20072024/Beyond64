import { Link } from "react-router-dom"
import { Field, Form } from "../components/Common"
import { authenticate } from "../services/api"

export default function Register() {
  return (
    <section className="panel stack">
      <h1>Create account</h1>
      <Form label="Register" submit={(values) => authenticate("register", values)}>
        <Field
          name="username"
          label="Username"
          minLength={3}
          maxLength={24}
          autoComplete="username"
        />
        <Field name="fullName" label="Full name" autoComplete="name" />
        <Field name="email" type="email" label="Email" autoComplete="email" />
        <Field
          name="password"
          type="password"
          label="Password"
          minLength={8}
          autoComplete="new-password"
        />
        <Field
          name="confirmPassword"
          type="password"
          label="Confirm password"
          minLength={8}
          autoComplete="new-password"
        />
      </Form>
      <p>Your full name starts as your public display name. You can edit it in Profile.</p>
      <Link className="accent" to="/login">
        Already registered? Log in
      </Link>
    </section>
  )
}
