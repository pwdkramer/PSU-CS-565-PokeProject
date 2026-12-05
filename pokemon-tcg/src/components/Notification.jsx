export default function Notification({ text, setNotificationText }) {
  return (
    text && (
      <div className="noticeContainer">
        <div
          className="notification"
          onAnimationEnd={() => setNotificationText(null)}
        >
          {text}
        </div>
      </div>
    )
  );
}
