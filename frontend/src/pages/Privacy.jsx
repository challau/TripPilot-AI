import { Link } from 'react-router-dom';

export default function Privacy() {
  return <article className="shell page narrow-page stack">
    <h1>Privacy and data use</h1>
    <h2>Planning a trip</h2>
    <p>Guest conversations stay in page memory. Your latest guest preview can stay in this tab for up to an hour. Signing in can save the preview if you leave the save option checked. We use a session cookie for up to seven days. Your browser stores appearance and assistant display choices.</p>
    <h2>Your account</h2>
    <p>We store your name, email, a password hash, saved plans, favourites, spending and conversations in MongoDB. Each conversation keeps up to 80 messages. We reuse preferences you save in your account. Avoid putting passport numbers, payment information or passwords in notes or messages.</p>
    <h2>When data leaves TripPilot</h2>
    <p>Questions go through our server, including when you use a browser model. Selecting Groq shares your question, recent messages, travel preferences, trip context and lookup results with Groq. A configured hosted model can also process signed-in questions. Running Ollama processes answers on the app server. Browser model downloads contact external model hosts.</p>
    <p>Travel searches can send places, dates, party sizes and coordinates to services including Open-Meteo, MET Norway, Wikipedia, Photon (Komoot) for OpenStreetMap data, Google, Transitous and Duffel. Currency conversion uses Frankfurter. Location access is optional and used for the requested search. Opening a map or operator link shares its search details with that provider. Email links use Resend when configured.</p>
    <h2>Your choices</h2>
    <p>Delete conversations in the assistant. Removing a trip hides it from your dashboard and can leave its records in the database. Account deletion removes your records from the active app database. Existing backups may retain copies until they expire. External providers follow their own retention policies.</p>
    <Link className="text-link" to="/account">Manage preferences or delete my account</Link>
  </article>;
}
