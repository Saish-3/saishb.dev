export default function SpeechPanel({
  label,
  prevLabel,
  displayed,
  done,
  showCursor,
}: {
  label: string;
  prevLabel: string;
  displayed: string;
  done: boolean;
  showCursor: boolean;
}) {
  return (
    <div className="speech-area" aria-live="off">
      <span className="prev-chapter mono" aria-hidden="true">
        {prevLabel}
      </span>
      <div className="speech-block" data-testid="speech-block" key={label}>
        <span className="speech-label mono">{label}</span>
        <p className="speech-text">
          {displayed}
          {showCursor && !done && <span className="type-cursor" aria-hidden="true" />}
        </p>
      </div>
    </div>
  );
}
