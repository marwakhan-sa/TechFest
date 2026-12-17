export default function Spinner({ label = 'Loading', full = false }) {
  return (
    <div className={full ? 'spinner-wrap full' : 'spinner-wrap'} role="status">
      <span className="spinner" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
