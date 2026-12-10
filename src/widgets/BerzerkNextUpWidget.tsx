import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import {
  VStack,
  HStack,
  Text,
  Spacer,
  Gauge,
} from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  opacity,
  padding,
  shapes,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { FALLBACK_WIDGET_SNAPSHOT, type BerzerkWidgetSnapshot } from './widgetTypes';

const BerzerkNextUpWidgetLayout = (
  props: BerzerkWidgetSnapshot,
  environment: WidgetEnvironment
) => {
  'widget';

  const family = environment.widgetFamily || 'systemMedium';
  const isAccented = Boolean(
    environment.widgetRenderingMode && environment.widgetRenderingMode !== 'fullColor'
  );
  const isDone = Boolean(props.isCompletedToday);
  const accent = props.accentHex || (isDone ? '#22D97A' : '#FF2E43');
  const bgHex = props.bgHex || '#0A0D13';
  const cardHex = props.cardHex || '#121722';
  const elevHex = props.elevHex || '#1B2333';
  const btnTextHex = props.buttonTextHex || '#FFFFFF';

  const homeUrl = 'berzerk://home';
  const safeTotal = props.cycleTotal > 0 ? props.cycleTotal : 1;
  const cycleRatio = Math.max(0, Math.min(1, props.cycleCompleted / safeTotal));
  const cycleRatioLabel = `${props.cycleCompleted}/${props.cycleTotal}`;
  const dots = props.cycleDots || [false, false, false, false, false, false, false];
  const dayLetters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const splitLabels =
    props.weekSplitLabels && props.weekSplitLabels.length === 7
      ? props.weekSplitLabels
      : ['—', '—', '—', '—', '—', '—', '—'];
  const weekTag =
    props.weekLabel && props.weekLabel !== 'BERZERK' ? props.weekLabel.toUpperCase() : '';
  const tomorrowTag = (props.tomorrowLabel || '').toUpperCase();
  const tomorrowShortTag = (props.tomorrowShortLabel || tomorrowTag).toUpperCase();
  const doneSummary = (props.completedSummary || 'COMPLETED TODAY').toUpperCase();
  const doneDuration = (props.completedDurationLabel || '').toUpperCase();
  const sessionMeta = (
    props.sessionMetaLabel ||
    (props.exerciseCount > 0
      ? `${props.exerciseCount} EX · ${props.totalWorkingSets} SETS`
      : 'OPEN BERZERK')
  ).toUpperCase();
  const weeklyVol = (props.weeklyVolumeLabel || '0 KG').toUpperCase();
  const weeklyDelta = (props.weeklyVolumeDeltaLabel || 'THIS WEEK').toUpperCase();
  const deltaPos = props.weeklyVolumeDeltaPos !== false;
  const streakLabel = (props.streakLabel || `${cycleRatioLabel} CYCLE`).toUpperCase();
  const latestPrTitle = (props.latestPrTitle || 'PERSONAL RECORD').toUpperCase();
  const latestPrValue = (props.latestPrValue || '—').toUpperCase();
  const fourthLabel = (props.fourthTileLabel || 'WEEKLY SETS').toUpperCase();
  const fourthValue = (props.fourthTileValue || '0 SETS').toUpperCase();
  const fourthSub = (props.fourthTileSub || 'THIS WEEK').toUpperCase();

  const primaryText = isAccented
    ? ({ type: 'hierarchical', style: 'primary' } as const)
    : '#F2F5FA';
  const secondaryText = isAccented
    ? ({ type: 'hierarchical', style: 'secondary' } as const)
    : '#7685A3';
  const subtleText = isAccented
    ? ({ type: 'hierarchical', style: 'secondary' } as const)
    : '#99A6BF';
  const accentText = isAccented
    ? ({ type: 'hierarchical', style: 'primary' } as const)
    : accent;
  const positiveText = isAccented
    ? ({ type: 'hierarchical', style: 'primary' } as const)
    : deltaPos
    ? '#22D97A'
    : '#FF9500';
  const cardBg = isAccented
    ? ({ type: 'hierarchical', style: 'quinary' } as const)
    : cardHex;
  const tileBg = isAccented
    ? ({ type: 'hierarchical', style: 'quaternary' } as const)
    : elevHex;
  const pillBg = isAccented
    ? ({ type: 'hierarchical', style: 'tertiary' } as const)
    : accent;
  const pillText = isAccented
    ? ({ type: 'hierarchical', style: 'primary' } as const)
    : btnTextHex;

  if (family === 'accessoryCircular') {
    return (
      <VStack
        alignment="center"
        spacing={2}
        modifiers={[widgetURL(homeUrl)]}
      >
        <Gauge
          value={cycleRatio}
          min={0}
          max={1}
          currentValueLabel={
            <Text modifiers={[font({ size: 12, weight: 'bold', design: 'monospaced' })]}>
              {cycleRatioLabel}
            </Text>
          }
          modifiers={[
            gaugeStyle('circularCapacity'),
            tint(accent),
          ]}
        >
          <Text modifiers={[font({ size: 9, weight: 'bold', design: 'monospaced' })]}>
            {isDone ? 'DONE' : props.badge}
          </Text>
        </Gauge>
      </VStack>
    );
  }

  if (family === 'accessoryRectangular') {
    const line1Left = isDone
      ? 'DONE TODAY'
      : props.isDeload
      ? 'DELOAD'
      : props.isRestDay
      ? 'RECOVERY'
      : 'NEXT UP';
    const line2 = isDone
      ? doneDuration
        ? `${props.title} · ${doneDuration}`
        : props.title
      : `${props.title} · ${props.dayLabel}`;
    const line3 = isDone ? tomorrowShortTag || doneSummary : sessionMeta;

    return (
      <VStack
        alignment="leading"
        spacing={2}
        modifiers={[
          frame({ maxWidth: 400, alignment: 'leading' }),
          widgetURL(homeUrl),
        ]}
      >
        <HStack spacing={4}>
          <Text
            modifiers={[
              font({ size: 9, weight: 'heavy', design: 'monospaced' }),
              foregroundStyle(accentText),
            ]}
          >
            {line1Left}
          </Text>
          <Spacer />
          {weekTag ? (
            <Text
              modifiers={[
                font({ size: 9, weight: 'bold', design: 'monospaced' }),
                foregroundStyle(secondaryText),
              ]}
            >
              {weekTag}
            </Text>
          ) : null}
        </HStack>

        <Text
          modifiers={[
            font({ size: 15, weight: 'heavy' }),
            lineLimit(1),
          ]}
        >
          {line2}
        </Text>

        <Text
          modifiers={[
            font({ size: 10, weight: 'semibold', design: 'monospaced' }),
            foregroundStyle(subtleText),
            lineLimit(1),
          ]}
        >
          {line3}
        </Text>
      </VStack>
    );
  }

  if (family === 'systemSmall') {
    const metaLine = isDone
      ? doneSummary
      : props.isRestDay
      ? 'RECOVERY DAY'
      : props.exerciseCount > 0
      ? `${props.exerciseCount} EX · ${props.totalWorkingSets} SETS`
      : 'OPEN BERZERK';
    const topSubLabel = isDone
      ? doneDuration
        ? `DONE · ${doneDuration}`
        : 'DONE TODAY'
      : props.dayLabel;
    const footerLeft = isDone
      ? tomorrowShortTag || `${cycleRatioLabel} CYCLE`
      : `${cycleRatioLabel} CYCLE`;
    const footerRight = isDone ? cycleRatioLabel : 'LAUNCH →';

    return (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[
          padding({ all: 13 }),
          containerBackground(bgHex, 'widget'),
          widgetURL(homeUrl),
        ]}
      >
        <HStack alignment="center">
          <Text
            modifiers={[
              font({ size: 9, weight: 'heavy', design: 'monospaced' }),
              foregroundStyle(pillText),
              padding({ horizontal: 7, vertical: 3 }),
              background(pillBg, shapes.roundedRectangle({ cornerRadius: 3 })),
            ]}
          >
            {props.badge}
          </Text>
          <Spacer />
          {weekTag ? (
            <Text
              modifiers={[
                font({ size: 10, weight: 'bold', design: 'monospaced' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              {weekTag}
            </Text>
          ) : null}
        </HStack>

        <Spacer />

        <HStack alignment="center" spacing={8}>
          <VStack
            modifiers={[
              frame({ width: 4, height: 50 }),
              background(accentText, shapes.roundedRectangle({ cornerRadius: 2 })),
            ]}
          >
            <Spacer />
          </VStack>
          <VStack alignment="leading" spacing={2}>
            <Text
              modifiers={[
                font({ size: 9, weight: 'bold', design: 'monospaced' }),
                foregroundStyle(isDone ? accentText : secondaryText),
                lineLimit(1),
              ]}
            >
              {topSubLabel}
            </Text>
            <Text
              modifiers={[
                font({ size: 18, weight: 'heavy' }),
                foregroundStyle(primaryText),
                lineLimit(1),
              ]}
            >
              {props.title}
            </Text>
            <Text
              modifiers={[
                font({ size: 10, weight: 'semibold', design: 'monospaced' }),
                foregroundStyle(subtleText),
                lineLimit(1),
              ]}
            >
              {metaLine}
            </Text>
          </VStack>
        </HStack>

        <HStack alignment="center" spacing={4}>
          <Text
            modifiers={[
              font({ size: 9, weight: 'bold', design: 'monospaced' }),
              foregroundStyle(isDone ? secondaryText : accentText),
              lineLimit(1),
            ]}
          >
            {footerLeft}
          </Text>
          <Spacer />
          <Text
            modifiers={[
              font({ size: 9, weight: 'bold', design: 'monospaced' }),
              foregroundStyle(isDone ? accentText : primaryText),
            ]}
          >
            {footerRight}
          </Text>
        </HStack>
      </VStack>
    );
  }

  if (family === 'systemMedium') {
    const rightHeader = weekTag ? `${cycleRatioLabel} · ${weekTag}` : `${cycleRatioLabel} CYCLE`;
    const cardTopLabel = isDone
      ? doneDuration
        ? `DONE TODAY · ${doneDuration}`
        : 'DONE TODAY'
      : `${props.isRestDay ? 'RECOVERY' : 'NEXT UP'} · ${props.dayLabel}`;
    const shortDelta = weeklyDelta.replace(' VS LAST WK', '');

    return (
      <VStack
        alignment="leading"
        spacing={9}
        modifiers={[
          padding({ all: 13 }),
          containerBackground(bgHex, 'widget'),
          widgetURL(homeUrl),
        ]}
      >
        <HStack alignment="center" spacing={6}>
          {/* Subtle micro-emblem: crisp 2-bar BZ slash mark */}
          <HStack alignment="center" spacing={2}>
            <VStack
              modifiers={[
                frame({ width: 4, height: 10 }),
                background(primaryText, shapes.roundedRectangle({ cornerRadius: 1 })),
              ]}
            >
              <Spacer />
            </VStack>
            <VStack
              modifiers={[
                frame({ width: 3, height: 7 }),
                background(accentText, shapes.roundedRectangle({ cornerRadius: 1 })),
              ]}
            >
              <Spacer />
            </VStack>
          </HStack>
          <Text
            modifiers={[
              font({ size: 11, weight: 'heavy', design: 'monospaced' }),
              foregroundStyle(primaryText),
            ]}
          >
            BERZERK
          </Text>
          {isDone ? (
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(pillText),
                padding({ horizontal: 6, vertical: 2 }),
                background(pillBg, shapes.roundedRectangle({ cornerRadius: 3 })),
              ]}
            >
              DONE
            </Text>
          ) : props.isDeload ? (
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(isAccented ? primaryText : '#0A0D13'),
                padding({ horizontal: 6, vertical: 2 }),
                background(
                  isAccented ? ({ type: 'hierarchical', style: 'tertiary' } as const) : '#FFC400',
                  shapes.roundedRectangle({ cornerRadius: 3 })
                ),
              ]}
            >
              DELOAD
            </Text>
          ) : null}
          <Spacer />
          <Text
            modifiers={[
              font({ size: 10, weight: 'bold', design: 'monospaced' }),
              foregroundStyle(secondaryText),
              lineLimit(1),
            ]}
          >
            {rightHeader}
          </Text>
        </HStack>

        <HStack
          alignment="center"
          spacing={10}
          modifiers={[
            padding({ horizontal: 10, vertical: 9 }),
            background(cardBg, shapes.roundedRectangle({ cornerRadius: 6 })),
          ]}
        >
          <VStack
            modifiers={[
              frame({ width: 4, height: 48 }),
              background(accentText, shapes.roundedRectangle({ cornerRadius: 2 })),
            ]}
          >
            <Spacer />
          </VStack>

          <VStack alignment="leading" spacing={2}>
            <Text
              modifiers={[
                font({ size: 9, weight: 'bold', design: 'monospaced' }),
                foregroundStyle(isDone ? accentText : secondaryText),
                lineLimit(1),
              ]}
            >
              {cardTopLabel}
            </Text>

            <Text
              modifiers={[
                font({ size: 17, weight: 'heavy' }),
                foregroundStyle(primaryText),
                lineLimit(1),
              ]}
            >
              {props.title}
            </Text>

            <Text
              modifiers={[
                font({ size: 10, weight: 'semibold', design: 'monospaced' }),
                foregroundStyle(subtleText),
                lineLimit(1),
              ]}
            >
              {sessionMeta}
            </Text>
          </VStack>

          <Spacer />

          <VStack
            alignment="trailing"
            spacing={2}
            modifiers={[
              padding({ horizontal: 9, vertical: 6 }),
              background(tileBg, shapes.roundedRectangle({ cornerRadius: 4 })),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              WEEK VOL
            </Text>
            <Text
              modifiers={[
                font({ size: 13, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(accentText),
                lineLimit(1),
              ]}
            >
              {weeklyVol}
            </Text>
            <Text
              modifiers={[
                font({ size: 8, weight: 'bold', design: 'monospaced' }),
                foregroundStyle(positiveText),
                lineLimit(1),
              ]}
            >
              {shortDelta}
            </Text>
          </VStack>
        </HStack>

        <HStack alignment="center">
          {dayLetters.map((lbl, idx) => {
            const done = Boolean(dots[idx]);
            return (
              <HStack key={idx} alignment="center" spacing={4}>
                <VStack
                  modifiers={[
                    frame({ width: 7, height: 7 }),
                    background(
                      done ? accentText : isAccented ? primaryText : '#2A354D',
                      shapes.roundedRectangle({ cornerRadius: 2 })
                    ),
                    opacity(done ? 1 : isAccented ? 0.28 : 1),
                  ]}
                >
                  <Spacer />
                </VStack>
                <Text
                  modifiers={[
                    font({ size: 9, weight: 'bold', design: 'monospaced' }),
                    foregroundStyle(done ? primaryText : secondaryText),
                    opacity(done ? 1 : 0.72),
                  ]}
                >
                  {lbl}
                </Text>
                {idx < 6 ? <Spacer /> : null}
              </HStack>
            );
          })}
        </HStack>
      </VStack>
    );
  }

  // systemLarge (4x4) — Cockpit Command Center
  const headerSubtitle = isDone
    ? ['DONE TODAY', doneDuration, weekTag].filter(Boolean).join(' · ')
    : [
        props.isDeload ? 'DELOAD' : props.isRestDay ? 'RECOVERY' : 'NEXT UP',
        props.dayLabel,
        weekTag,
      ]
        .filter(Boolean)
        .join(' · ');

  const headerBadgeText = isDone
    ? doneSummary
    : props.isRestDay
    ? 'REST DAY'
    : `${props.exerciseCount} EX · ${props.totalWorkingSets} SETS`;

  return (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[
        containerBackground(bgHex, 'widget'),
        widgetURL(homeUrl),
      ]}
    >
      {/* Top Cockpit Banner (Flat matte with 4px left racing stripe) */}
      <HStack
        alignment="center"
        spacing={10}
        modifiers={[
          padding({ horizontal: 14, vertical: 13 }),
          background(cardBg),
        ]}
      >
        <VStack
          modifiers={[
            frame({ width: 4, height: 40 }),
            background(accentText, shapes.roundedRectangle({ cornerRadius: 2 })),
          ]}
        >
          <Spacer />
        </VStack>

        <VStack alignment="leading" spacing={2}>
          <Text
            modifiers={[
              font({ size: 9, weight: 'heavy', design: 'monospaced' }),
              foregroundStyle(accentText),
              lineLimit(1),
            ]}
          >
            {headerSubtitle}
          </Text>
          <Text
            modifiers={[
              font({ size: 20, weight: 'heavy' }),
              foregroundStyle(primaryText),
              lineLimit(1),
            ]}
          >
            {props.title}
          </Text>
        </VStack>
        <Spacer />
        <Text
          modifiers={[
            font({ size: 9, weight: 'bold', design: 'monospaced' }),
            foregroundStyle(pillText),
            padding({ horizontal: 8, vertical: 5 }),
            background(pillBg, shapes.roundedRectangle({ cornerRadius: 4 })),
          ]}
        >
          {headerBadgeText}
        </Text>
      </HStack>

      {/* 2x2 Telemetry Grid */}
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[padding({ horizontal: 14, vertical: 12 })]}
      >
        <HStack alignment="center" spacing={8}>
          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              frame({ maxWidth: 400, alignment: 'leading' }),
              padding({ horizontal: 11, vertical: 9 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 6 })),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              WEEKLY VOLUME
            </Text>
            <Text
              modifiers={[
                font({ size: 17, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(primaryText),
                lineLimit(1),
              ]}
            >
              {weeklyVol}
            </Text>
            <Text
              modifiers={[
                font({ size: 9, weight: 'bold', design: 'monospaced' }),
                foregroundStyle(positiveText),
                lineLimit(1),
              ]}
            >
              {weeklyDelta}
            </Text>
          </VStack>

          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              frame({ maxWidth: 400, alignment: 'leading' }),
              padding({ horizontal: 11, vertical: 9 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 6 })),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              CYCLE PROGRESS
            </Text>
            <Text
              modifiers={[
                font({ size: 17, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(accentText),
                lineLimit(1),
              ]}
            >
              {`${cycleRatioLabel} LIFTS`}
            </Text>
            <Text
              modifiers={[
                font({ size: 9, weight: 'bold', design: 'monospaced' }),
                foregroundStyle(subtleText),
                lineLimit(1),
              ]}
            >
              {streakLabel}
            </Text>
          </VStack>
        </HStack>

        <HStack alignment="center" spacing={8}>
          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              frame({ maxWidth: 400, alignment: 'leading' }),
              padding({ horizontal: 11, vertical: 9 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 6 })),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              LATEST PR
            </Text>
            <Text
              modifiers={[
                font({ size: 16, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(primaryText),
                lineLimit(1),
              ]}
            >
              {latestPrValue}
            </Text>
            <Text
              modifiers={[
                font({ size: 9, weight: 'semibold', design: 'monospaced' }),
                foregroundStyle(subtleText),
                lineLimit(1),
              ]}
            >
              {latestPrTitle}
            </Text>
          </VStack>

          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              frame({ maxWidth: 400, alignment: 'leading' }),
              padding({ horizontal: 11, vertical: 9 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 6 })),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              {fourthLabel}
            </Text>
            <Text
              modifiers={[
                font({ size: 16, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(primaryText),
                lineLimit(1),
              ]}
            >
              {fourthValue}
            </Text>
            <Text
              modifiers={[
                font({ size: 9, weight: 'semibold', design: 'monospaced' }),
                foregroundStyle(subtleText),
                lineLimit(1),
              ]}
            >
              {fourthSub}
            </Text>
          </VStack>
        </HStack>

        {/* 7-Day Mon-Sun Split Strip (Square Cockpit Pips) */}
        <HStack
          alignment="center"
          modifiers={[
            padding({ horizontal: 10, vertical: 9 }),
            background(tileBg, shapes.roundedRectangle({ cornerRadius: 6 })),
          ]}
        >
          {dayLetters.map((lbl, idx) => {
            const done = Boolean(dots[idx]);
            const tag = (splitLabels[idx] || '—').toUpperCase();
            return (
              <HStack key={idx} alignment="center">
                <VStack alignment="center" spacing={3}>
                  <Text
                    modifiers={[
                      font({ size: 9, weight: 'bold', design: 'monospaced' }),
                      foregroundStyle(done ? primaryText : secondaryText),
                    ]}
                  >
                    {lbl}
                  </Text>
                  <VStack
                    modifiers={[
                      frame({ width: 7, height: 7 }),
                      background(
                        done ? accentText : isAccented ? primaryText : '#2A354D',
                        shapes.roundedRectangle({ cornerRadius: 2 })
                      ),
                      opacity(done ? 1 : isAccented ? 0.28 : 1),
                    ]}
                  >
                    <Spacer />
                  </VStack>
                  <Text
                    modifiers={[
                      font({ size: 8, weight: 'bold', design: 'monospaced' }),
                      foregroundStyle(done ? accentText : secondaryText),
                      lineLimit(1),
                    ]}
                  >
                    {tag}
                  </Text>
                </VStack>
                {idx < 6 ? <Spacer /> : null}
              </HStack>
            );
          })}
        </HStack>
      </VStack>

      <Spacer />

      {/* Footer */}
      <HStack
        alignment="center"
        modifiers={[
          padding({ horizontal: 14, vertical: 10 }),
          background(cardBg),
        ]}
      >
        <Text
          modifiers={[
            font({ size: 10, weight: 'bold', design: 'monospaced' }),
            foregroundStyle(secondaryText),
            lineLimit(1),
          ]}
        >
          {isDone && tomorrowTag ? tomorrowTag : sessionMeta}
        </Text>
        <Spacer />
        <HStack alignment="center" spacing={5}>
          <HStack alignment="center" spacing={1.5}>
            <VStack
              modifiers={[
                frame({ width: 3, height: 8 }),
                background(primaryText, shapes.roundedRectangle({ cornerRadius: 1 })),
              ]}
            >
              <Spacer />
            </VStack>
            <VStack
              modifiers={[
                frame({ width: 2.5, height: 6 }),
                background(accentText, shapes.roundedRectangle({ cornerRadius: 1 })),
              ]}
            >
              <Spacer />
            </VStack>
          </HStack>
          <Text
            modifiers={[
              font({ size: 10, weight: 'heavy', design: 'monospaced' }),
              foregroundStyle(accentText),
            ]}
          >
            BERZERK →
          </Text>
        </HStack>
      </HStack>
    </VStack>
  );
};

export const BerzerkNextUpWidget = createWidget<BerzerkWidgetSnapshot>(
  'BerzerkNextUpWidget',
  BerzerkNextUpWidgetLayout
);
