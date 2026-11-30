export default function BattleActionsTrainerEntry({ selected, onCardClick }) {
  return (
    <li key={selected.id} className={'battleActionsPanelEntry'}>
      <span class="attackNameBadge">{selected.name}</span>
      <button
        type="button"
        className="battleActionsPanelButton"
        onClick={onCardClick ? () => onCardClick(ability) : undefined}
      >
        <div className="attackEffect">
          <p className="effectDescription">{selected.effect}</p>
        </div>
      </button>
    </li>
  );
}
