export default function Notification({
  notificationText,
  setNotificationText,
}) {
  if (!notificationText) return null;

  const isEndGame =
    notificationText.startsWith('You Win') ||
    notificationText.startsWith('You Lose');

  const className = isEndGame ? 'gameOverNotification' : 'notification';

  return (
    <div key={notificationText} className="noticeContainer">
      <div
        className={className}
        onAnimationEnd={isEndGame ? undefined : () => setNotificationText(null)}
      >
        {notificationText}
      </div>
    </div>
  );
}
