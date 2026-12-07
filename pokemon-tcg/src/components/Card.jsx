import { useState } from 'react';
import costIconLookup from '../helpers/iconLookups.js';
import { STATUS_BADGE_STYLES } from '../types/actions.js';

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
  damageCounters = 0,
  statusEffects = [],
}) {
  // onCardDrop used for evolve, moving, adding energy
  const [isDragOver, setDragOver] = useState(false);
  const myId = instanceId;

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
      const instanceId = e.dataTransfer.getData('text/plain');
      if (instanceId && onCardDrop) {
        onCardDrop(instanceId, myId); // call the drop action function if exists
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

  const damageCounterOverlay =
    damageCounters === 0 ? (
      <span></span>
    ) : (
      <span className="damageCountersWrapper">
        {Array.from({ length: damageCounters }, (_, i) => {
          return (
            <img
              className="damageCounter"
              src={costIconLookup['DamageCounter']}
              alt={`Damage Icon Number: ${i}`}
              loading="lazy"
              draggable={false}
            />
          );
        })}
      </span>
    );

  const statusEffectsOverlay =
    statusEffects.length === 0 ? (
      <span></span>
    ) : (
      <span className="statusEffectsWrapper">
        {statusEffects.map(({ name }) => {
          const { backgroundColor, color, text } = STATUS_BADGE_STYLES[name];
          return (
            <span
              className="statusBadge"
              style={{ backgroundColor: backgroundColor, color: color }}
            >
              {text}
            </span>
          );
        })}
      </span>
    );

  const classes = ['cardWrapper'];
  selected && classes.push('selected');
  isDragOver && classes.push('isDraggedOver');

  return (
    <li
      key={instanceId}
      className={classes.join(' ')}
      ref={(node) => registerCardRef?.(instanceId, node)}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', instanceId);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart?.(id);
      }}
      onDragEnd={() => {
        onDragEnd?.(instanceId);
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
      {damageCounterOverlay}
      {statusEffectsOverlay}
    </li>
  );
}
