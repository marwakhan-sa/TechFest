import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="wrap page narrow">
      <h1>Page not found</h1>
      <div className="panel">
        <p>There is nothing at this address. Check the link, or head back to the home page.</p>
        <Link className="btn btn-primary" to="/">Back to Home</Link>
      </div>
    </section>
  );
}
