export default function Notification({
  notificationText,
  setNotificationText,
}) {
  console.log(notificationText);
  return (
    notificationText && (
      <div key={notificationText} className="noticeContainer">
        <div
          className="notification"
          onAnimationEnd={() => setNotificationText(null)}
        >
          {notificationText}
        </div>
      </div>
    )
  );
}
