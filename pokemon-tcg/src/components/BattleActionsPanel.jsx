import { memo } from 'react';
import BattleActionsPanelEntry from './BattleActionsPanelEntry';
import BattleActionsHealthEntry from './BattleActionsHealthEntry';
import BattleActionsTrainerEntry from './BattleActionsTrainerEntry';
import BattleActionsAbilityEntry from './BattleActionsAbilityEntry';
import BattleActionsRetreatEntry from './BattleActionsRetreatEntry';

export default memo(function BattleActionsPanel({
  attacks,
  selectedCard,
  onClick,
  onAbility,
  onRetreat,
  isInteractive,
}) {
  const rowData = [];

  if (selectedCard?.category === 'Pokemon') {
    rowData.push(<BattleActionsHealthEntry selected={selectedCard} />);
    rowData.push(
      ...attacks.map((attack) => {
        return (
          <BattleActionsPanelEntry
            attack={attack}
            onClick={isInteractive ? onClick : undefined}
          />
        );
      }),
    );
    selectedCard.abilities &&
      rowData.push(
        <BattleActionsAbilityEntry
          ability={selectedCard.abilities[0]}
          onAbility={isInteractive ? onAbility : undefined}
        />,
      );
    rowData.push(
      <BattleActionsRetreatEntry
        selectedCard={selectedCard}
        onRetreat={isInteractive ? onRetreat : undefined}
      />,
    );
  } else if (selectedCard?.category === 'Trainer') {
    rowData.push(<BattleActionsTrainerEntry selected={selectedCard} />);
  }

  return (
    <aside id="battleActionsContainer">
      Battle Actions
      <ol id="battleActions">{rowData}</ol>
    </aside>
  );
});
