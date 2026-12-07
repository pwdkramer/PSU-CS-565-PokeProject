export default function TurnBanner({ text, setTurnBannerText }) {
  return (
    text && (
      <div className="noticeContainer">
        <div
          className="turnBanner"
          onAnimationEnd={() => setTurnBannerText(null)}
        >
          {text}
        </div>
      </div>
    )
  );
}
