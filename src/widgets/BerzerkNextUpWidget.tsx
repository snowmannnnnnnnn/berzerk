import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import {
  VStack,
  HStack,
  Text,
  Spacer,
  Gauge,
  Circle,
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
  const accent = props.accentHex || (isDone ? '#30D158' : '#91A8C0');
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
    props.weekLabel && props.weekLabel !== 'BERZERK' ? props.weekLabel : '';
  const tomorrowTag = props.tomorrowLabel || '';
  const tomorrowShortTag = props.tomorrowShortLabel || tomorrowTag;
  const doneSummary = props.completedSummary || 'Completed today';
  const doneDuration = props.completedDurationLabel || '';
  const sessionMeta =
    props.sessionMetaLabel ||
    (props.exerciseCount > 0
      ? `${props.exerciseCount} ex · ${props.totalWorkingSets} sets`
      : 'Open BERZERK');
  const weeklyVol = props.weeklyVolumeLabel || '0 kg';
  const weeklyDelta = props.weeklyVolumeDeltaLabel || 'This week';
  const deltaPos = props.weeklyVolumeDeltaPos !== false;
  const streakLabel = props.streakLabel || `${cycleRatioLabel} cycle`;
  const latestPrTitle = props.latestPrTitle || 'Personal Record';
  const latestPrValue = props.latestPrValue || '—';
  const fourthLabel = props.fourthTileLabel || 'WEEKLY SETS';
  const fourthValue = props.fourthTileValue || '0 sets';
  const fourthSub = props.fourthTileSub || 'This week';

  // Adaptive styles so widgets stay crisp in both Full Color and iOS Clear/Tinted glass modes.
  const primaryText = isAccented
    ? ({ type: 'hierarchical', style: 'primary' } as const)
    : '#FFFFFF';
  const secondaryText = isAccented
    ? ({ type: 'hierarchical', style: 'secondary' } as const)
    : '#9CA3AF';
  const subtleText = isAccented
    ? ({ type: 'hierarchical', style: 'secondary' } as const)
    : '#C7CDD6';
  const accentText = isAccented
    ? ({ type: 'hierarchical', style: 'primary' } as const)
    : accent;
  const positiveText = isAccented
    ? ({ type: 'hierarchical', style: 'primary' } as const)
    : deltaPos
    ? '#5CE0A0'
    : '#FF9F0A';
  const cardBg = isAccented
    ? ({ type: 'hierarchical', style: 'quinary' } as const)
    : '#23262E';
  const tileBg = isAccented
    ? ({ type: 'hierarchical', style: 'quaternary' } as const)
    : '#1B1E26';
  const pillBg = isAccented
    ? ({ type: 'hierarchical', style: 'tertiary' } as const)
    : accent;
  const pillText = isAccented
    ? ({ type: 'hierarchical', style: 'primary' } as const)
    : '#0E0F12';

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
            <Text modifiers={[font({ size: 12, weight: 'bold', design: 'rounded' })]}>
              {cycleRatioLabel}
            </Text>
          }
          modifiers={[
            gaugeStyle('circularCapacity'),
            tint(accent),
          ]}
        >
          <Text modifiers={[font({ size: 9, weight: 'semibold' })]}>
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
              font({ size: 10, weight: 'heavy' }),
              foregroundStyle(accentText),
            ]}
          >
            {line1Left}
          </Text>
          <Spacer />
          {weekTag ? (
            <Text
              modifiers={[
                font({ size: 10, weight: 'semibold' }),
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
            font({ size: 11, weight: 'medium' }),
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
      ? 'Recovery day'
      : props.exerciseCount > 0
      ? `${props.exerciseCount} ex · ${props.totalWorkingSets} sets`
      : 'Open BERZERK';
    const topSubLabel = isDone
      ? doneDuration
        ? `DONE TODAY · ${doneDuration}`
        : 'DONE TODAY'
      : props.dayLabel;
    const footerLeft = isDone
      ? tomorrowShortTag || `${cycleRatioLabel} cycle`
      : `${cycleRatioLabel} cycle`;
    const footerRight = isDone ? cycleRatioLabel : 'Open →';

    return (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[
          padding({ all: 14 }),
          containerBackground('#16181F', 'widget'),
          widgetURL(homeUrl),
        ]}
      >
        <HStack alignment="center">
          <Text
            modifiers={[
              font({ size: 10, weight: 'heavy' }),
              foregroundStyle(pillText),
              padding({ horizontal: 8, vertical: 3 }),
              background(pillBg, shapes.capsule()),
            ]}
          >
            {props.badge}
          </Text>
          <Spacer />
          {weekTag ? (
            <Text
              modifiers={[
                font({ size: 11, weight: 'semibold' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              {weekTag}
            </Text>
          ) : null}
        </HStack>

        <Spacer />

        <VStack alignment="leading" spacing={2}>
          <Text
            modifiers={[
              font({ size: 10, weight: 'bold' }),
              foregroundStyle(isDone ? accentText : secondaryText),
              lineLimit(1),
            ]}
          >
            {topSubLabel}
          </Text>
          <Text
            modifiers={[
              font({ size: 19, weight: 'heavy' }),
              foregroundStyle(primaryText),
              lineLimit(1),
            ]}
          >
            {props.title}
          </Text>
          <Text
            modifiers={[
              font({ size: 11, weight: 'medium' }),
              foregroundStyle(subtleText),
              lineLimit(1),
            ]}
          >
            {metaLine}
          </Text>
        </VStack>

        <HStack alignment="center" spacing={4}>
          <Text
            modifiers={[
              font({ size: 10, weight: 'bold' }),
              foregroundStyle(isDone ? secondaryText : accentText),
              lineLimit(1),
            ]}
          >
            {footerLeft}
          </Text>
          <Spacer />
          <Text
            modifiers={[
              font({ size: 10, weight: 'semibold' }),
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
    const rightHeader = weekTag ? `${cycleRatioLabel} · ${weekTag}` : `${cycleRatioLabel} cycle`;
    const cardTopLabel = isDone
      ? doneDuration
        ? `DONE TODAY · ${doneDuration}`
        : 'DONE TODAY'
      : `${props.isRestDay ? 'RECOVERY' : 'NEXT UP'} · ${props.dayLabel}`;
    const shortDelta = weeklyDelta.replace(' vs last wk', '');

    return (
      <VStack
        alignment="leading"
        spacing={10}
        modifiers={[
          padding({ all: 14 }),
          containerBackground('#16181F', 'widget'),
          widgetURL(homeUrl),
        ]}
      >
        <HStack alignment="center" spacing={6}>
          <Text
            modifiers={[
              font({ size: 11, weight: 'heavy' }),
              foregroundStyle(primaryText),
            ]}
          >
            BERZERK
          </Text>
          {isDone ? (
            <Text
              modifiers={[
                font({ size: 9, weight: 'heavy' }),
                foregroundStyle(pillText),
                padding({ horizontal: 6, vertical: 2 }),
                background(pillBg, shapes.capsule()),
              ]}
            >
              DONE
            </Text>
          ) : props.isDeload ? (
            <Text
              modifiers={[
                font({ size: 9, weight: 'heavy' }),
                foregroundStyle(isAccented ? primaryText : '#0E0F12'),
                padding({ horizontal: 6, vertical: 2 }),
                background(
                  isAccented ? ({ type: 'hierarchical', style: 'tertiary' } as const) : '#9ED8F5',
                  shapes.capsule()
                ),
              ]}
            >
              DELOAD
            </Text>
          ) : null}
          <Spacer />
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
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
            padding({ horizontal: 12, vertical: 10 }),
            background(cardBg, shapes.roundedRectangle({ cornerRadius: 14 })),
          ]}
        >
          <VStack alignment="leading" spacing={3}>
            <HStack alignment="center" spacing={5}>
              <Circle
                modifiers={[
                  frame({ width: 7, height: 7 }),
                  foregroundStyle(accentText),
                ]}
              />
              <Text
                modifiers={[
                  font({ size: 10, weight: 'bold' }),
                  foregroundStyle(isDone ? accentText : secondaryText),
                  lineLimit(1),
                ]}
              >
                {cardTopLabel}
              </Text>
            </HStack>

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
                font({ size: 11, weight: 'medium' }),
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
              padding({ horizontal: 10, vertical: 6 }),
              background(tileBg, shapes.roundedRectangle({ cornerRadius: 10 })),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              WEEK VOL
            </Text>
            <Text
              modifiers={[
                font({ size: 13, weight: 'heavy', design: 'rounded' }),
                foregroundStyle(accentText),
                lineLimit(1),
              ]}
            >
              {weeklyVol}
            </Text>
            <Text
              modifiers={[
                font({ size: 9, weight: 'bold' }),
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
                <Circle
                  modifiers={[
                    frame({ width: 8, height: 8 }),
                    foregroundStyle(
                      done ? accentText : isAccented ? primaryText : '#343946'
                    ),
                    opacity(done ? 1 : isAccented ? 0.28 : 1),
                  ]}
                />
                <Text
                  modifiers={[
                    font({ size: 10, weight: 'semibold' }),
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

  // systemLarge (4x4) — Live Metrics Command Center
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
    ? 'Rest Day'
    : `${props.exerciseCount} ex · ${props.totalWorkingSets} sets`;

  return (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[
        containerBackground('#16181F', 'widget'),
        widgetURL(homeUrl),
      ]}
    >
      {/* Top Accent Banner */}
      <HStack
        alignment="center"
        modifiers={[
          padding({ horizontal: 16, vertical: 13 }),
          background(
            isAccented ? ({ type: 'hierarchical', style: 'quaternary' } as const) : accent
          ),
        ]}
      >
        <VStack alignment="leading" spacing={2}>
          <Text
            modifiers={[
              font({ size: 10, weight: 'heavy' }),
              foregroundStyle(isAccented ? secondaryText : '#0E0F12'),
              lineLimit(1),
            ]}
          >
            {headerSubtitle}
          </Text>
          <Text
            modifiers={[
              font({ size: 22, weight: 'heavy' }),
              foregroundStyle(isAccented ? primaryText : '#0E0F12'),
              lineLimit(1),
            ]}
          >
            {props.title}
          </Text>
        </VStack>
        <Spacer />
        <Text
          modifiers={[
            font({ size: 11, weight: 'bold' }),
            foregroundStyle(primaryText),
            padding({ horizontal: 10, vertical: 5 }),
            background(
              isAccented ? ({ type: 'hierarchical', style: 'tertiary' } as const) : '#0E0F12',
              shapes.capsule()
            ),
          ]}
        >
          {headerBadgeText}
        </Text>
      </HStack>

      {/* 2x2 Live Metrics Grid */}
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[padding({ horizontal: 14, vertical: 12 })]}
      >
        {/* Row 1: Weekly Volume + Cycle & Streak */}
        <HStack alignment="center" spacing={8}>
          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              frame({ maxWidth: 400, alignment: 'leading' }),
              padding({ horizontal: 12, vertical: 10 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 12 })),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 9, weight: 'heavy' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              WEEKLY VOLUME
            </Text>
            <Text
              modifiers={[
                font({ size: 18, weight: 'heavy', design: 'rounded' }),
                foregroundStyle(primaryText),
                lineLimit(1),
              ]}
            >
              {weeklyVol}
            </Text>
            <Text
              modifiers={[
                font({ size: 10, weight: 'bold' }),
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
              padding({ horizontal: 12, vertical: 10 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 12 })),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 9, weight: 'heavy' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              CYCLE PROGRESS
            </Text>
            <Text
              modifiers={[
                font({ size: 18, weight: 'heavy', design: 'rounded' }),
                foregroundStyle(accentText),
                lineLimit(1),
              ]}
            >
              {`${cycleRatioLabel} lifts`}
            </Text>
            <Text
              modifiers={[
                font({ size: 10, weight: 'bold' }),
                foregroundStyle(subtleText),
                lineLimit(1),
              ]}
            >
              {streakLabel}
            </Text>
          </VStack>
        </HStack>

        {/* Row 2: Latest PR + Bodyweight / Weekly Sets */}
        <HStack alignment="center" spacing={8}>
          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              frame({ maxWidth: 400, alignment: 'leading' }),
              padding({ horizontal: 12, vertical: 10 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 12 })),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 9, weight: 'heavy' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              LATEST PR
            </Text>
            <Text
              modifiers={[
                font({ size: 17, weight: 'heavy', design: 'rounded' }),
                foregroundStyle(primaryText),
                lineLimit(1),
              ]}
            >
              {latestPrValue}
            </Text>
            <Text
              modifiers={[
                font({ size: 10, weight: 'semibold' }),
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
              padding({ horizontal: 12, vertical: 10 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 12 })),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 9, weight: 'heavy' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              {fourthLabel}
            </Text>
            <Text
              modifiers={[
                font({ size: 17, weight: 'heavy', design: 'rounded' }),
                foregroundStyle(primaryText),
                lineLimit(1),
              ]}
            >
              {fourthValue}
            </Text>
            <Text
              modifiers={[
                font({ size: 10, weight: 'semibold' }),
                foregroundStyle(subtleText),
                lineLimit(1),
              ]}
            >
              {fourthSub}
            </Text>
          </VStack>
        </HStack>

        {/* 7-Day Mon-Sun Split Strip */}
        <HStack
          alignment="center"
          modifiers={[
            padding({ horizontal: 10, vertical: 9 }),
            background(tileBg, shapes.roundedRectangle({ cornerRadius: 12 })),
          ]}
        >
          {dayLetters.map((lbl, idx) => {
            const done = Boolean(dots[idx]);
            const tag = splitLabels[idx] || '—';
            return (
              <HStack key={idx} alignment="center">
                <VStack alignment="center" spacing={3}>
                  <Text
                    modifiers={[
                      font({ size: 9, weight: 'bold' }),
                      foregroundStyle(done ? primaryText : secondaryText),
                    ]}
                  >
                    {lbl}
                  </Text>
                  <Circle
                    modifiers={[
                      frame({ width: 7, height: 7 }),
                      foregroundStyle(
                        done ? accentText : isAccented ? primaryText : '#343946'
                      ),
                      opacity(done ? 1 : isAccented ? 0.28 : 1),
                    ]}
                  />
                  <Text
                    modifiers={[
                      font({ size: 8, weight: 'semibold' }),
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
          padding({ horizontal: 16, vertical: 10 }),
          background(
            isAccented ? ({ type: 'hierarchical', style: 'quinary' } as const) : '#12141A'
          ),
        ]}
      >
        <Text
          modifiers={[
            font({ size: 11, weight: 'medium' }),
            foregroundStyle(secondaryText),
            lineLimit(1),
          ]}
        >
          {isDone && tomorrowTag ? tomorrowTag : sessionMeta}
        </Text>
        <Spacer />
        <Text
          modifiers={[
            font({ size: 11, weight: 'bold' }),
            foregroundStyle(pillText),
            padding({ horizontal: 10, vertical: 5 }),
            background(pillBg, shapes.capsule()),
          ]}
        >
          Open →
        </Text>
      </HStack>
    </VStack>
  );
};

export const BerzerkNextUpWidget = createWidget<BerzerkWidgetSnapshot>(
  'BerzerkNextUpWidget',
  BerzerkNextUpWidgetLayout,
  FALLBACK_WIDGET_SNAPSHOT
);
