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
  strokeBorder,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import type { BerzerkWidgetSnapshot } from './widgetTypes';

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
  const borderHex = props.borderHex || '#2A354D';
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
  const sessionMeta = (
    props.sessionMetaLabel ||
    (props.exerciseCount > 0
      ? `${props.exerciseCount} EX · ${props.totalWorkingSets} SETS`
      : 'OPEN BERZERK')
  ).toUpperCase();

  const weeklySetsCount =
    typeof props.weeklySetsCount === 'number' ? props.weeklySetsCount : 0;
  const weeklySetsLabel = (
    props.weeklySetsLabel || `${weeklySetsCount} SETS`
  ).toUpperCase();
  const weeklySetsDelta = (props.weeklySetsDeltaLabel || 'THIS WEEK').toUpperCase();
  const weeklySetsShortDelta = weeklySetsDelta
    .replace(' VS LAST WK', ' WK')
    .replace(' THIS WK', '');
  const setsDeltaPos = props.weeklySetsDeltaPos !== false;
  const todayPrCount = typeof props.todayPrCount === 'number' ? props.todayPrCount : 0;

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
    : setsDeltaPos
    ? '#22D97A'
    : '#FF9500';
  const cardBg = isAccented
    ? ({ type: 'hierarchical', style: 'quinary' } as const)
    : cardHex;
  const tileBg = isAccented
    ? ({ type: 'hierarchical', style: 'quaternary' } as const)
    : elevHex;
  const borderStyle = isAccented
    ? ({ type: 'hierarchical', style: 'quaternary' } as const)
    : borderHex;
  const pillBg = isAccented
    ? ({ type: 'hierarchical', style: 'tertiary' } as const)
    : accent;
  const pillText = isAccented
    ? ({ type: 'hierarchical', style: 'primary' } as const)
    : btnTextHex;

  // 1. Lock Screen Circular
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

  // 2. Lock Screen Rectangular (zero elapsed minutes — sets, PRs & what's next)
  if (family === 'accessoryRectangular') {
    const line1Left = isDone
      ? 'DONE TODAY'
      : props.isDeload
      ? 'DELOAD'
      : props.isRestDay
      ? 'RECOVERY'
      : `NEXT UP · ${props.dayLabel}`;
    const line1Right = isDone ? `${cycleRatioLabel} WK` : weekTag;
    const line2 = isDone
      ? todayPrCount > 0
        ? `${props.title} · ${todayPrCount} PR`
        : props.totalWorkingSets > 0
        ? `${props.title} · ${props.totalWorkingSets} SETS`
        : props.title
      : props.title;
    const line3 = isDone ? tomorrowShortTag || doneSummary : sessionMeta;

    return (
      <HStack
        alignment="center"
        spacing={7}
        modifiers={[
          frame({ maxWidth: 400, alignment: 'leading' }),
          widgetURL(homeUrl),
        ]}
      >
        <VStack
          modifiers={[
            frame({ width: 3, height: 42 }),
            background(accentText, shapes.roundedRectangle({ cornerRadius: 1.5 })),
          ]}
        >
          <Spacer />
        </VStack>

        <VStack alignment="leading" spacing={2}>
          <HStack spacing={4}>
            <Text
              modifiers={[
                font({ size: 9, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(accentText),
                lineLimit(1),
              ]}
            >
              {line1Left}
            </Text>
            <Spacer />
            {line1Right ? (
              <Text
                modifiers={[
                  font({ size: 9, weight: 'bold', design: 'monospaced' }),
                  foregroundStyle(secondaryText),
                  lineLimit(1),
                ]}
              >
                {line1Right}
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
      </HStack>
    );
  }

  // 3. Home Screen Small (2x2) — Concentric cockpit card with B/Z micro mark
  if (family === 'systemSmall') {
    const topSubLabel = isDone
      ? 'DONE TODAY'
      : props.isRestDay
      ? 'RECOVERY'
      : `NEXT UP · ${props.dayLabel}`;
    const metaLine = isDone
      ? doneSummary
      : props.isRestDay
      ? tomorrowShortTag || 'RECOVERY DAY'
      : props.exerciseCount > 0
      ? `${props.exerciseCount} EX · ${props.totalWorkingSets} SETS`
      : 'OPEN BERZERK';
    const footerLeft = isDone
      ? tomorrowShortTag || `${cycleRatioLabel} LIFTS`
      : `${cycleRatioLabel} LIFTS`;
    const footerRight = isDone ? `${cycleRatioLabel} WK` : 'START →';

    return (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[
          padding({ all: 12 }),
          containerBackground(bgHex, 'widget'),
          widgetURL(homeUrl),
        ]}
      >
        <HStack alignment="center" spacing={5}>
          <HStack alignment="center" spacing={1.5}>
            <VStack
              modifiers={[
                frame({ width: 3.5, height: 9 }),
                background(primaryText, shapes.roundedRectangle({ cornerRadius: 1 })),
              ]}
            >
              <Spacer />
            </VStack>
            <VStack
              modifiers={[
                frame({ width: 2.5, height: 6.5 }),
                background(accentText, shapes.roundedRectangle({ cornerRadius: 1 })),
              ]}
            >
              <Spacer />
            </VStack>
          </HStack>
          <Text
            modifiers={[
              font({ size: 9, weight: 'heavy', design: 'monospaced' }),
              foregroundStyle(pillText),
              padding({ horizontal: 6, vertical: 2.5 }),
              background(
                pillBg,
                shapes.roundedRectangle({ cornerRadius: 5, roundedCornerStyle: 'continuous' })
              ),
            ]}
          >
            {props.badge}
          </Text>
          <Spacer />
          {weekTag ? (
            <Text
              modifiers={[
                font({ size: 9, weight: 'bold', design: 'monospaced' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              {weekTag}
            </Text>
          ) : null}
        </HStack>

        <HStack
          alignment="center"
          spacing={8}
          modifiers={[
            padding({ horizontal: 9, vertical: 8 }),
            background(cardBg, shapes.containerRelativeShape()),
            strokeBorder({
              content: borderStyle,
              style: { lineWidth: 1 },
              shape: 'containerRelativeShape',
            }),
          ]}
        >
          <VStack
            modifiers={[
              frame({ width: 3.5, height: 46 }),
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
              {metaLine}
            </Text>
          </VStack>
          <Spacer />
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
              font({ size: 9, weight: 'heavy', design: 'monospaced' }),
              foregroundStyle(isDone ? accentText : primaryText),
            ]}
          >
            {footerRight}
          </Text>
        </HStack>
      </VStack>
    );
  }

  // 4. Home Screen Medium (4x2) — Concentric cockpit card + WK SETS pod + M-S pip tray
  if (family === 'systemMedium') {
    const rightHeader = weekTag ? `${cycleRatioLabel} · ${weekTag}` : `${cycleRatioLabel} CYCLE`;
    const cardTopLabel = isDone
      ? 'DONE TODAY'
      : `${props.isRestDay ? 'RECOVERY' : 'NEXT UP'} · ${props.dayLabel}`;

    return (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[
          padding({ all: 12 }),
          containerBackground(bgHex, 'widget'),
          widgetURL(homeUrl),
        ]}
      >
        <HStack alignment="center" spacing={6}>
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
                background(
                  pillBg,
                  shapes.roundedRectangle({ cornerRadius: 4, roundedCornerStyle: 'continuous' })
                ),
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
                  shapes.roundedRectangle({ cornerRadius: 4, roundedCornerStyle: 'continuous' })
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
            padding({ horizontal: 10, vertical: 8 }),
            background(
              cardBg,
              shapes.roundedRectangle({ cornerRadius: 12, roundedCornerStyle: 'continuous' })
            ),
            strokeBorder({
              content: borderStyle,
              style: { lineWidth: 1 },
              shape: 'roundedRectangle',
              cornerRadius: 12,
            }),
          ]}
        >
          <VStack
            modifiers={[
              frame({ width: 4, height: 46 }),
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
              background(
                tileBg,
                shapes.roundedRectangle({ cornerRadius: 8, roundedCornerStyle: 'continuous' })
              ),
              strokeBorder({
                content: borderStyle,
                style: { lineWidth: 1 },
                shape: 'roundedRectangle',
                cornerRadius: 8,
              }),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              WK SETS
            </Text>
            <Text
              modifiers={[
                font({ size: 15, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(accentText),
                lineLimit(1),
              ]}
            >
              {String(weeklySetsCount)}
            </Text>
            <Text
              modifiers={[
                font({ size: 8, weight: 'bold', design: 'monospaced' }),
                foregroundStyle(positiveText),
                lineLimit(1),
              ]}
            >
              {weeklySetsShortDelta}
            </Text>
          </VStack>
        </HStack>

        <HStack
          alignment="center"
          modifiers={[
            padding({ horizontal: 10, vertical: 7 }),
            background(cardBg, shapes.containerRelativeShape()),
            strokeBorder({
              content: borderStyle,
              style: { lineWidth: 1 },
              shape: 'containerRelativeShape',
            }),
          ]}
        >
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

  // 5. Home Screen Large (4x4) — Uniform 12pt inset + ContainerRelativeShape hero & split rail
  const headerSubtitle = isDone
    ? ['DONE TODAY', weekTag].filter(Boolean).join(' · ')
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
      spacing={8}
      modifiers={[
        padding({ all: 12 }),
        containerBackground(bgHex, 'widget'),
        widgetURL(homeUrl),
      ]}
    >
      {/* Top Concentric Cockpit Hero Card */}
      <HStack
        alignment="center"
        spacing={10}
        modifiers={[
          padding({ horizontal: 12, vertical: 10 }),
          background(cardBg, shapes.containerRelativeShape()),
          strokeBorder({
            content: borderStyle,
            style: { lineWidth: 1 },
            shape: 'containerRelativeShape',
          }),
        ]}
      >
        <VStack
          modifiers={[
            frame({ width: 4, height: 38 }),
            background(accentText, shapes.roundedRectangle({ cornerRadius: 2 })),
          ]}
        >
          <Spacer />
        </VStack>

        <VStack alignment="leading" spacing={2}>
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
                font({ size: 9, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(accentText),
                lineLimit(1),
              ]}
            >
              {headerSubtitle}
            </Text>
          </HStack>
          <Text
            modifiers={[
              font({ size: 19, weight: 'heavy' }),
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
            background(
              pillBg,
              shapes.roundedRectangle({ cornerRadius: 7, roundedCornerStyle: 'continuous' })
            ),
          ]}
        >
          {headerBadgeText}
        </Text>
      </HStack>

      {/* 2x2 Bordered Telemetry Grid */}
      <VStack alignment="leading" spacing={8}>
        <HStack alignment="center" spacing={8}>
          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              frame({ maxWidth: 400, alignment: 'leading' }),
              padding({ horizontal: 11, vertical: 9 }),
              background(
                cardBg,
                shapes.roundedRectangle({ cornerRadius: 10, roundedCornerStyle: 'continuous' })
              ),
              strokeBorder({
                content: borderStyle,
                style: { lineWidth: 1 },
                shape: 'roundedRectangle',
                cornerRadius: 10,
              }),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              WEEKLY SETS
            </Text>
            <Text
              modifiers={[
                font({ size: 17, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(primaryText),
                lineLimit(1),
              ]}
            >
              {weeklySetsLabel}
            </Text>
            <Text
              modifiers={[
                font({ size: 9, weight: 'bold', design: 'monospaced' }),
                foregroundStyle(positiveText),
                lineLimit(1),
              ]}
            >
              {weeklySetsDelta}
            </Text>
          </VStack>

          <VStack
            alignment="leading"
            spacing={3}
            modifiers={[
              frame({ maxWidth: 400, alignment: 'leading' }),
              padding({ horizontal: 11, vertical: 9 }),
              background(
                cardBg,
                shapes.roundedRectangle({ cornerRadius: 10, roundedCornerStyle: 'continuous' })
              ),
              strokeBorder({
                content: borderStyle,
                style: { lineWidth: 1 },
                shape: 'roundedRectangle',
                cornerRadius: 10,
              }),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 8, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(secondaryText),
                lineLimit(1),
              ]}
            >
              WEEKLY CYCLE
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
              background(
                cardBg,
                shapes.roundedRectangle({ cornerRadius: 10, roundedCornerStyle: 'continuous' })
              ),
              strokeBorder({
                content: borderStyle,
                style: { lineWidth: 1 },
                shape: 'roundedRectangle',
                cornerRadius: 10,
              }),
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
              background(
                cardBg,
                shapes.roundedRectangle({ cornerRadius: 10, roundedCornerStyle: 'continuous' })
              ),
              strokeBorder({
                content: borderStyle,
                style: { lineWidth: 1 },
                shape: 'roundedRectangle',
                cornerRadius: 10,
              }),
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
      </VStack>

      <Spacer />

      {/* Bottom Concentric 7-Day Split Strip */}
      <HStack
        alignment="center"
        modifiers={[
          padding({ horizontal: 10, vertical: 9 }),
          background(tileBg, shapes.containerRelativeShape()),
          strokeBorder({
            content: borderStyle,
            style: { lineWidth: 1 },
            shape: 'containerRelativeShape',
          }),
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
  );
};

export const BerzerkNextUpWidget = createWidget<BerzerkWidgetSnapshot>(
  'BerzerkNextUpWidget',
  BerzerkNextUpWidgetLayout
);
