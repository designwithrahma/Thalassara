interface Props {
  pct: number;
  message: string;
  ready: boolean;
  leaving: boolean;
  onStart: () => void;
  error?: string | null;
  hasSave?: boolean;
}
export default function Intro({
  pct,
  message,
  ready,
  leaving,
  onStart,
  error,
  hasSave,
}: Props) {
  return (
    <section
      aria-label="Welcome to Thalassara"
      className={`intro-screen ${leaving ? "intro-leaving" : ""}`}
    >
      <header className="intro-header">
        <span>Independent expedition</span>
        <span>900 years beneath the sea</span>
      </header>
      <div className="intro-copy">
        <p className="intro-kicker">A world that chose the ocean</p>
        <h1>THALASSARA</h1>
        <p className="intro-subtitle">The Drowned City</p>
        <p className="intro-story">
          They did not flee the rising water.
          <br />
          They lowered their city into it.
        </p>
        <p className="intro-description">
          Drift through forgotten temples. Wake a sleeping reef.
          <br className="hidden sm:block" /> Discover what a civilization chose
          to leave behind.
        </p>
        {error ? (
          <div role="alert" className="intro-error">
            <p>{error}</p>
            <button onClick={() => location.reload()}>Reload expedition</button>
          </div>
        ) : ready ? (
          <button className="descent-button" onClick={onStart}>
            {hasSave ? "Continue Expedition" : "Begin the Descent"}
            <span aria-hidden="true">↓</span>
          </button>
        ) : (
          <div
            className="loading-record"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={message}
          >
            <div>
              <span>{message}</span>
              <span>{pct}%</span>
            </div>
            <i style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
      <footer className="intro-footer">
        <span>Eight relics. Five seals. One forgotten truth.</span>
        <span>Headphones recommended</span>
      </footer>
    </section>
  );
}
