import { Link } from "react-router-dom"
export default function Home() {
  return <section className="panel stack">
    <h1>Every square.<br/><em>Endless possibilities.</em></h1>
    <Link className="primary" to="/rooms">Private Rooms</Link>
  </section>
}
