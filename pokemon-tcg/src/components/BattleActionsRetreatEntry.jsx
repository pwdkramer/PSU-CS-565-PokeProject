export default function BattleActionsRetreatEntry({ selectedCard, onRetreat }) {
  const { id, name, retreat } = selectedCard;

  return (
    <li key={`${name}-retreat`} className={'battleActionsPanelEntry'}>
      <span class="attackNameBadge">Retreat</span>
      <button
        type="button"
        className="battleActionsPanelButton"
        onClick={onRetreat ? () => onRetreat(id) : undefined}
      >
        <div className="attackInfoMain">
          <span className="attackCost">
            {Array.from({ length: retreat }, (_, i) => {
              return (
                <img
                  className="costIcon"
                  src={'costIcons/Colorless-attack.png'} // all retreats are colorless
                  alt={`Card Retreat Icon Type Colorless: ${i}`}
                  height="25"
                  width="25"
                  loading="lazy"
                />
              );
            })}
          </span>
        </div>
        <div className="attackEffect">
          <p className="effectDescription">
            Retreat to bench, consuming the energy cards shown above
          </p>
        </div>
      </button>
    </li>
  );
}
