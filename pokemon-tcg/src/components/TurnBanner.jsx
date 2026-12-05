export default function TurnBanner({ text, setTurnBannerText }) {
  return (
    text &&
    <div className="turnBannerContainer">
      <div
        className="turnBanner"
        onAnimationEnd={() => setTurnBannerText(null)}
      >
        {text}
      </div>
    </div>
  );
}
