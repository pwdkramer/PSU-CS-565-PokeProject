import costIconLookup from '../helpers/iconLookups.js';

export default function BattleActionsHealthEntry({ selected }) {
  const { attachedEnergy } = selected;
  return (
    <li key={'HP'} className={'battleActionsPanelEntry'}>
      <div className={'hpPanel attackInfoMain'}>
        <span className="attackDamage">{`HP: ${selected.hp}`}</span>
        <span className="attackCost attachedEnergy">
          {attachedEnergy.map(({ name }) => {
            return (
              <>
                <img
                  className="costIcon"
                  src={costIconLookup[name]}
                  alt={`Card Icon Type: ${name}`}
                  height="25"
                  width="25"
                  loading="lazy"
                />
                {name.startsWith('Double') && (
                  <img
                    className="costIcon"
                    src={costIconLookup[name]}
                    alt={`Card Icon Type: ${name}`}
                    height="25"
                    width="25"
                    loading="lazy"
                  />
                )}
              </>
            );
          })}
        </span>
      </div>
    </li>
  );
}
