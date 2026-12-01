import CardContainer, { getPlaceholder } from './CardContainer';
import ScrollableCardContainer from './ScrollableCardContainer';
import BattleHistory from './BattleHistory';
import BattleActionsPanel from './BattleActionsPanel';
import MatchMaking from './MatchMaking.jsx';
import { useLoaderData } from 'react-router-dom';
import { useState, useCallback, useRef, useEffect } from 'react';
import CARD_ANIMATIONS from '../animations/cardAnimations.js';
import socket from '../websocket/socket.js';
import socketEvents from '../websocket/socketEvents.js';
import { GameContext } from '../types/gameContext.js';
import Player from '../types/player.js';
import { verifyEnergyRequirement, getStage } from '../types/RawCard.js';
import {
  checkForWeakness,
  checkForResistance,
} from '../helpers/damageUtils.js';

const STARTINGHANDSIZE = 100;

export default function BattleArena() {
  const { data, error } = useLoaderData();

  // const {shuffleCount = 1, deck = []} = data ?? {};
  const deck = data;

  const cardRefs = useRef(new Map());
  const oppCardRefs = useRef(new Map());

  const [turnBtnText, setTurnBtnText] = useState('End Turn');
  const [matchMakingStatus, setMatchMakingStatus] = useState('searching');
  const [turnCount, setTurnCount] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [selected, setSelected] = useState(null);
  const [opponentBench, setOpponentBench] = useState(
    getPlaceholder(5, 'opponentBench'),
  );
  const [opponentActive, setOpponentActive] = useState(
    getPlaceholder(1, 'opponentActive'),
  );
  const [selfActive, setSelfActive] = useState(getPlaceholder(1, 'selfActive'));
  const [selfBench, setSelfBench] = useState(getPlaceholder(5, 'selfBench'));
  const [selfHand, setSelfHand] = useState(deck?.slice(0, STARTINGHANDSIZE));
  const [selfDeck, setSelfDeck] = useState(deck?.slice(STARTINGHANDSIZE));
  const [selfDiscard, setSelfDiscard] = useState([]);
  const [history, setHistory] = useState([]);
  const [battleActions, setBattleActions] = useState([]);
  const [battleAbility, setBattleAbility] = useState({});

  const player = useRef(
    new Player(selfActive[0], selfBench, selfHand, selfDeck, selfDiscard, null),
  );

  useEffect(() => {
    socket.emit(socketEvents.matchMakeRequest);
    socket.on(socketEvents.matchStart, () => setMatchMakingStatus('battle'));
    socket.on(socketEvents.battleStart, async (opponentContext) => {
      const flippingCards = [
        oppCardRefs.current.get(opponentContext.attacker.instanceId),
      ];
      opponentContext.bench.forEach((card) => {
        if (card.id.startsWith('base')) {
          flippingCards.push(oppCardRefs.current.get(card.instanceId));
        }
      });

      let animation = CARD_ANIMATIONS.CardFlipP1;

      const animPart1 = flippingCards.map((card) => {
        return card.animate(animation.action, animation.timing);
      });

      await Promise.all(animPart1.map((anim) => anim.finished));

      setOpponentActive([opponentContext.attacker]);
      setOpponentBench(opponentContext.bench);

      animation = CARD_ANIMATIONS.CardFlipP2;

      const animPart2 = flippingCards.map((card) => {
        return card.animate(animation.action, animation.timing);
      });

      await Promise.all(animPart2.map((anim) => anim.finished));

      animPart1.forEach((anim) => anim.cancel());
      animPart2.forEach((anim) => anim.cancel());
    });
    socket.on(socketEvents.contextUpdate, (opponentContext) => {
      setOpponentActive([opponentContext.attacker]);
      setOpponentBench(opponentContext.bench);
    });
    socket.on(socketEvents.yourTurn, (isMyTurn) => {
      isMyTurn
        ? setTurnBtnText('End Turn')
        : setTurnBtnText('Awaiting Opponent');
      console.log('into yourturn');
      setTurnCount((prev) => prev + 1);
      if (isMyTurn) {
        drawCard();
      }
    });
    socket.on(socketEvents.attack, (myContext, theirContext, history) => {
      console.log(history);

      setSelfActive([myContext.attacker]);
      setSelfBench(myContext.bench);
      setOpponentActive([theirContext.attacker]);
      setOpponentBench(theirContext.bench);

      const { attackName, actions, historyType } = history;

      setHistory((prev) => {
        return [
          ...prev,
          ...actions.map((action) => {
            switch (action.type) {
              case 'damageAction': {
                const {
                  attacker,
                  defender,
                  damage,
                  isCriticalHit,
                  resistanceModifier,
                } = action;
                return {
                  text: `${attacker}: attacks using ${attackName} for ${damage === 0 ? 'No' : damage} damage to ${defender}`,
                  timestamp: Date.now(),
                  historyType: historyType,
                };
              }
              case 'coinFlipAction': {
                const { attacker, success } = action;
                return {
                  text: `${attacker}: flips a coin ... it's a ${success ? 'SUCCESS' : 'FAIL'}`,
                  timestamp: Date.now(),
                  historyType: historyType,
                };
              }
              case 'coinDamageAction': {
                const {
                  attacker,
                  defender,
                  successCount,
                  damage,
                  totalFlips,
                  isCriticalHit,
                  resistanceModifier,
                } = action;

                return {
                  text: `${attacker}: flips ${totalFlips} coin ... ${successCount} succeed! ${attacker} attacks using ${attackName} for ${damage === 0 ? 'No' : damage} damage to ${defender}`,
                  timestamp: Date.now(),
                  historyType: historyType,
                };
              }
              case 'statusAction': {
                const { defender, name } = action;
                return {
                  text: `${defender} now has status effect: ${name}!`,
                  timestamp: Date.now(),
                  historyType: historyType,
                };
              }
              case 'discardEnergyAction': {
                const { victim, energyRemoved } = action;
                return {
                  text: `${victim} looses ${energyRemoved} energy`,
                  timestamp: Date.now(),
                  historyType: historyType,
                };
              }
              case 'benchSwap': {
                const { success, attacker, swap, with: swap2 } = action;
                const postfix = success
                  ? `Success! ${swap} swapped with ${swap2}`
                  : 'Failed';
                return {
                  text: `${attackName} attempts to swap defender with bench ... ${postfix}`,
                  timestamp: Date.now(),
                  historyType: historyType,
                };
              }
              case 'damageCounterMultiplier': {
                const {
                  attacker,
                  defender,
                  counterSrc,
                  extraDamage,
                  counterCount,
                  damage,
                  isCriticalHit,
                  resistanceModifier,
                } = action;

                return {
                  text: `${attacker}: attacks using ${attackName} for ${extraDamage === 0 ? 'No' : extraDamage} extra damage due to the ${counterCount} damage counters on ${counterSrc} for a total of ${damage === 0 ? 'No' : damage} damage to ${defender}`,
                  timestamp: Date.now(),
                  historyType: historyType,
                };
              }
              case 'changeAttributeAction': {
                const { victim, attribute, to } = action;
                return {
                  text: `${victim}: uses ${attackName} ... its ${attribute} is changed to ${to}`,
                  timestamp: Date.now(),
                  historyType: historyType,
                };
              }
              case 'extraEnergyDamage': {
                const {
                  attacker,
                  defender,
                  extraDamage,
                  damage,
                  isCriticalHit,
                  resistanceModifier,
                } = action;
                return {
                  text: `${attacker}: uses ${attackName} for ${extraDamage === 0 ? 'No' : extraDamage} extra damage due to extra attached energy for a total of ${damage === 0 ? 'No' : damage} damage to ${defender}`,
                  timestamp: Date.now(),
                  historyType: historyType,
                };
              }
              default: {
                return {
                  text: `Not Implemented Yet`,
                  timestamp: Date.now(),
                  historyType: historyType,
                };
              }
            }
          }),
        ];
      });
    });
  }, []);

  const drawCard = useCallback(() => {
    setSelfDeck((prev) => {
      if (prev.length === 0) return prev;

      const [topCard, ...remainingDeck] = prev;
      setSelfHand((prevHand) => {
        return [...prevHand, topCard];
      });

      return remainingDeck;
    });
  }, []);
  const updatePlayer = () => {
    player.current = new Player(
      selfActive[0],
      selfBench,
      selfHand,
      selfDeck,
      selfDiscard,
      selected,
    );
  };
  const registerCardRef = useCallback((id, node) => {
    if (node) {
      cardRefs.current.set(id, node);
    } else {
      cardRefs.current.delete(id);
    }
  }, []);
  const registerOpponentRef = useCallback((id, node) => {
    if (node) {
      oppCardRefs.current.set(id, node);
    } else {
      oppCardRefs.current.delete(id);
    }
  }, []);
  const onActiveClickHandler = useCallback((card) => {
    setBattleActions(card.attacks);
    setSelected(card);
  }, []);
  const onBenchClickHandler = useCallback((card) => {
    // const actionData = card.abilities ? [...card.attacks, card.abilities] : card.attacks;
    setBattleActions(card.attacks);
    setSelected(card);
  }, []);
  const onHandClickHandler = useCallback((card) => {
    const cardType = card.category; // only trainer cards can be played from hand
    if (cardType === 'Trainer') {
      setBattleActions(card.effect);
      setSelected(card);
    }
  });
  const onRetreatClickHandler = useCallback((id) => {
    console.log('retreated called on', id);
  });
  const onAbilityClickHandler = useCallback(
    async (ability) => {},
    [selected, isAnimating],
  );
  const onAttackClickHandler = useCallback(
    async (attack) => {
      if (isAnimating || !selected) return;
      if (selfActive[0].category === 'placeholder') return;
      if (selected.id !== selfActive[0].id) return;
      if (opponentActive[0].category === 'placeholder') return;

      // need to validate attack is possible and websocket to server!
      const { attachedEnergy, name, instanceId } = selected;
      const {
        name: opponentName,
        id: opponentId,
        instanceId: oppInstanceId,
      } = opponentActive[0];
      const { name: attackName, damage, cost, effect, parsed } = attack;

      // verify enough energy and of correc type is attached
      if (!verifyEnergyRequirement(attachedEnergy, cost)) return;

      updatePlayer();
      socket.emit(socketEvents.attack, player.current, attack);

      const isCriticalHit = checkForWeakness(selfActive[0], opponentActive[0]); // x2 damage
      const resistanceModifier = checkForResistance(
        selfActive[0],
        opponentActive[0],
      ); // returns value: eg -30
      // then, if successful:
      let totalDamage = damage;
      if (totalDamage) {
        totalDamage = isCriticalHit && totalDamage * 2;
        totalDamage += resistanceModifier;
      }

      const attackingCard = cardRefs.current.get(instanceId); // actual <Card/> component
      const defendingCard = oppCardRefs.current.get(oppInstanceId);

      setIsAnimating(true);

      const animation = CARD_ANIMATIONS.AttackSelf;
      const attackAnimation = attackingCard.animate(
        animation.action,
        animation.timing,
      );
      await attackAnimation.finished;

      const defendingAnimation = CARD_ANIMATIONS.DamagedOpponent;
      const defendAnimation = defendingCard.animate(
        defendingAnimation.action,
        defendingAnimation.timing,
      );
      await defendAnimation.finished;

      /*
      setHistory((prev) => {
        return [
          ...prev,
          {
            text: `${name}: Attack using ${attackName} for ${totalDamage ?? 'No'} damage to ${opponentName}`,
            timestamp: Date.now(),
            historyType: 'self',
          },
        ];
      });
      */

      setIsAnimating(false);
    },
    [selected, isAnimating, selfActive, opponentActive],
  );
  const onCardDrop = useCallback(
    (movingId, replacedId) => {
      let nextHand = selfHand;
      let nextActive = selfActive;
      let nextBench = selfBench;

      const hand = nextHand.find((card) => card.id === movingId);
      const active = nextActive.find((card) => card.id === movingId);
      const bench = nextBench.find((card) => card.id === movingId);
      const movingCard = hand ?? active ?? bench;

      if (!movingCard) return;

      const replacedActive = nextActive.find((card) => card.id === replacedId);
      const replacedBench = nextBench.find((card) => card.id === replacedId);
      const replaceCard = replacedActive ?? replacedBench;

      if (!replaceCard) return;

      // prevent dropping on self
      if (hand && hand.id === replacedId) return;
      if (active && active.id === replacedId) return;
      if (bench && bench.id === replacedId) return;

      const movingCardType = movingCard.category;
      const replacedCardType = replaceCard.category;

      if (movingCardType === 'Trainer') return; // don't drop trainer cards, they play from hand
      if (movingCardType === 'Energy' && replacedCardType === 'placeholder')
        return; // energy can only be played on a pokemon
      if (
        movingCardType === 'Pokemon' &&
        replacedCardType === 'Pokemon' &&
        movingCard.evolveFromId !== replaceCard.id
      ) {
        return; // need to verify that the moving card is an immediate evolve of current card
      }
      if (
        movingCardType === 'Pokemon' &&
        replacedCardType === 'placeholder' &&
        getStage(movingCard) > 0 &&
        hand
      ) {
        return; // only basic types can go in the empty slots from hand
      }

      if (hand) {
        // remove moving card from correct place
        // hand gets smaller
        nextHand = selfHand.filter((card) => card.id !== movingId);
      } else if (active) {
        const movingIndex = selfActive.indexOf(active);
        const temp = getPlaceholder(1, 'selfActive')[0];
        temp.id = `selfActive${movingIndex}`;
        nextActive = selfActive.with(movingIndex, temp);
      } else if (bench) {
        const movingIndex = selfBench.indexOf(bench);
        const temp = getPlaceholder(1, 'selfBench')[0];
        temp.id = `selfBench${movingIndex}`;
        nextBench = selfBench.with(movingIndex, temp);
      }

      // insert moving card to correct place
      if (movingCardType === 'Energy') {
        replaceCard.attachedEnergy.push(movingCard);
      } else if (replacedId.startsWith('selfBench')) {
        // replacing an empty slot
        const replacedIndex = Number(replacedId.replace('selfBench', ''));
        nextBench = nextBench.with(replacedIndex, movingCard);
      } else if (replacedId.startsWith('selfActive')) {
        // replacing an empty slot
        const replacedIndex = Number(replacedId.replace('selfActive', ''));
        nextActive = nextActive.with(replacedIndex, movingCard);
      } else if (
        movingCardType === 'Pokemon' &&
        replacedCardType === 'Pokemon'
      ) {
        // evolve, so keep energy cards
        movingCard.attachedEnergy.push(...replaceCard.attachedEnergy);

        nextActive = nextActive.map((card) => {
          if (card.id === replacedId) {
            return movingCard;
          }
          return card;
        });

        nextBench = nextBench.map((card) => {
          if (card.id === replacedId) {
            return movingCard;
          }
          return card;
        });
      }

      // update react state
      setSelfHand(nextHand);
      setSelfActive(nextActive);
      setSelfBench(nextBench);
      setSelected(null);

      player.current = new Player(
        nextActive[0],
        nextBench,
        nextHand,
        selfDeck,
        selfDiscard,
        selected,
      );
      socket.emit(socketEvents.battleUpdate, player.current);
    },
    [selfHand, selfBench, selfActive, selected],
  );
  const endTurnClickHandler = useCallback(() => {
    setTurnBtnText((prev) => {
      if (prev === 'End Turn') return 'Awaiting Opponent';
      return 'End Turn';
    });
    setTurnCount((prev) => prev + 1);
    updatePlayer();
    socket.emit(socketEvents.turnEnd, player.current);
  });
  const cancelSearchHandler = useCallback(() => {
    socket.emit(socketEvents.matchMakeCancel);
    setMatchMakingStatus('battle'); // TEMPORARY!
  });

  if (error) {
    return (
      <>
        <h1>Available Cards</h1>
        <p role="alert">Error: {error}</p>
      </>
    );
  }

  if (matchMakingStatus === 'searching') {
    return <MatchMaking onClickHandler={cancelSearchHandler} />;
  }

  const isBoardInteractive = turnBtnText === 'End Turn' ? true : false; // this doesn't need to be state

  if (matchMakingStatus === 'battle') {
    return (
      <div className="battleArena">
        <CardContainer
          cards={opponentBench}
          selectedCardId={selected?.id}
          registerCardRef={registerOpponentRef}
          id="opponentBench"
        />

        <BattleHistory history={history} />

        <section id="centerStage">
          <CardContainer
            cards={opponentActive}
            selectedCardId={selected?.id}
            registerCardRef={registerOpponentRef}
            id="opponentActive"
          />
          <img id="arenaIcon" src="battle-arena.jpg" />
          <button
            type="button"
            id="endTurnButton"
            onClick={isBoardInteractive ? endTurnClickHandler : null}
            disabled={!isBoardInteractive}
          >
            {turnBtnText}
          </button>
          <CardContainer
            cards={selfActive}
            selectedCardId={selected?.id}
            registerCardRef={registerCardRef}
            id="selfActive"
            draggable={isBoardInteractive}
            canDrop={isBoardInteractive}
            onCardClick={onActiveClickHandler}
            onCardDrop={onCardDrop}
            onRetreat={onRetreatClickHandler}
          />
        </section>

        <BattleActionsPanel
          attacks={battleActions}
          selectedCard={selected}
          onClick={onAttackClickHandler}
          onAbility={onAbilityClickHandler}
          isInteractive={isBoardInteractive && turnCount >= 2}
        />

        <CardContainer
          cards={selfBench}
          id="selfBench"
          selectedCardId={selected?.id}
          registerCardRef={registerCardRef}
          draggable={isBoardInteractive}
          canDrop={isBoardInteractive}
          onCardClick={onBenchClickHandler}
          onCardDrop={onCardDrop}
        />
        <ScrollableCardContainer
          cards={selfHand}
          selectedCardId={selected?.id}
          id="selfHand"
          visibleCount={8}
          draggable={isBoardInteractive}
          onCardClick={onHandClickHandler}
        />
      </div>
    );
  }
}
