import { useState } from 'react';

export default function Card({
  id,
  instanceId,
  image,
  name,
  highres,
  selected,
  onClick,
  registerCardRef,
  buttonLabel,
  draggable = false,
  onDragStart,
  onDragEnd,
  canDrop = false,
  onCardDrop,
}) {
  // onCardDrop used for evolve, moving, adding energy
  const [isDragOver, setDragOver] = useState(false);
  const myId = id;

  const handleDragOver = (e) => {
    if (canDrop) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move'; // controls the feedback given to user about the drag action
      // https://developer.mozilla.org/en-US/docs/Web/API/DataTransfer/dropEffect
      if (!isDragOver) {
        setDragOver(true);
      }
    }
  };

  const handleDragLeave = () => {
    if (isDragOver) {
      setDragOver(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (canDrop) {
      const id = e.dataTransfer.getData('text/plain');
      if (id && onCardDrop) {
        onCardDrop(id, myId); // call the drop action function if exists
      }
    }
  };

  const cardImage = (
    <img
      className="cardImage"
      src={highres ? `${image}/high.webp` : `${image}/low.webp`}
      alt={`Card ID: ${id} With name: ${name}`}
      loading="lazy"
      draggable={false}
    />
  );

  const classes = ['cardWrapper'];
  selected && classes.push('selected');
  isDragOver && classes.push('isDraggedOver');

  return (
    <li
      key={id}
      className={classes.join(' ')}
      ref={(node) => registerCardRef?.(instanceId, node)}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart?.(id);
      }}
      onDragEnd={() => {
        onDragEnd?.(id);
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {onClick ? (
        <button
          type="button"
          className="card-button"
          onClick={onClick}
          aria-label={buttonLabel}
        >
          {cardImage}
        </button>
      ) : (
        cardImage
      )}
    </li>
  );
}
