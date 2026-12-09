import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import {
  VStack,
  HStack,
  Text,
  Spacer,
  Gauge,
  Circle,
  Link,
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
  const accent = props.accentHex || '#D7F36B';
  const homeUrl = 'berzerk://home';
  const startUrl = props.isRestDay ? homeUrl : 'berzerk://start-next';
  const safeTotal = props.cycleTotal > 0 ? props.cycleTotal : 1;
  const cycleRatio = Math.max(0, Math.min(1, props.cycleCompleted / safeTotal));
  const cycleRatioLabel = `${props.cycleCompleted}/${props.cycleTotal}`;
  const exercises = props.exercises || [];
  const dots = props.cycleDots || [false, false, false, false, false, false, false];
  const dayLetters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const weekTag =
    props.weekLabel && props.weekLabel !== 'BERZERK' ? props.weekLabel : '';

  // Adaptive styles so widgets stay crisp in both Full Color and iOS Clear/Tinted glass modes.
  // In accented/vibrant modes, opaque hex backgrounds render as solid white masks; hierarchical
  // fills render as translucent frosted layers that preserve text contrast.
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
  const cardBg = isAccented
    ? ({ type: 'hierarchical', style: 'quinary' } as const)
    : '#23262E';
  const pillBg = isAccented
    ? ({ type: 'hierarchical', style: 'tertiary' } as const)
    : accent;
  const pillText = isAccented
    ? ({ type: 'hierarchical', style: 'primary' } as const)
    : '#0E0F12';
  const subtlePillBg = isAccented
    ? ({ type: 'hierarchical', style: 'quaternary' } as const)
    : '#16181F';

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
            {props.badge}
          </Text>
        </Gauge>
      </VStack>
    );
  }

  if (family === 'accessoryRectangular') {
    const leadExercise = exercises[0];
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
            {props.isDeload ? 'DELOAD' : props.isRestDay ? 'RECOVERY' : 'NEXT UP'}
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
          {`${props.title} · ${props.dayLabel}`}
        </Text>

        <Text
          modifiers={[
            font({ size: 11, weight: 'medium' }),
            foregroundStyle(subtleText),
            lineLimit(1),
          ]}
        >
          {leadExercise
            ? `${leadExercise.name} · ${leadExercise.restLabel}`
            : `${props.exerciseCount} ex · ${props.totalWorkingSets} sets`}
        </Text>
      </VStack>
    );
  }

  if (family === 'systemSmall') {
    const metaLine = props.isRestDay
      ? 'Recovery day'
      : props.exerciseCount > 0
      ? `${props.exerciseCount} ex · ${props.totalWorkingSets} sets`
      : 'Open BERZERK';

    // iOS WidgetKit only allows a single tap target on systemSmall, so tapping opens Home.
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
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle(secondaryText),
              lineLimit(1),
            ]}
          >
            {props.dayLabel}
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

        <HStack alignment="center">
          <Text
            modifiers={[
              font({ size: 11, weight: 'bold' }),
              foregroundStyle(accentText),
            ]}
          >
            {`${cycleRatioLabel} cycle`}
          </Text>
          <Spacer />
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle(primaryText),
            ]}
          >
            Open →
          </Text>
        </HStack>
      </VStack>
    );
  }

  if (family === 'systemMedium') {
    const previewNames = exercises
      .slice(0, 2)
      .map((e) => e.name)
      .join(' · ');
    const subtitleText =
      previewNames ||
      (props.isRestDay
        ? 'Cycle complete · Optional Skip Rest'
        : 'Tap Start to train');
    const rightHeader = weekTag ? `${cycleRatioLabel} · ${weekTag}` : `${cycleRatioLabel} cycle`;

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
          {props.isDeload ? (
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
                  foregroundStyle(secondaryText),
                  lineLimit(1),
                ]}
              >
                {`${props.isRestDay ? 'RECOVERY' : 'NEXT UP'} · ${props.dayLabel}`}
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
              {subtitleText}
            </Text>
          </VStack>

          <Spacer />

          <Link destination={startUrl}>
            <Text
              modifiers={[
                font({ size: 12, weight: 'bold' }),
                foregroundStyle(pillText),
                padding({ horizontal: 12, vertical: 7 }),
                background(pillBg, shapes.roundedRectangle({ cornerRadius: 10 })),
              ]}
            >
              {props.isRestDay ? 'Rest' : 'Start'}
            </Text>
          </Link>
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

  // systemLarge (4x4) & fallback
  const visibleExercises = exercises.slice(0, 4);
  const headerSubtitle = [
    props.isDeload ? 'DELOAD' : props.isRestDay ? 'RECOVERY' : 'NEXT UP',
    props.dayLabel,
    weekTag,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[
        containerBackground('#16181F', 'widget'),
        widgetURL(homeUrl),
      ]}
    >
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
          {props.isRestDay
            ? 'Rest Day'
            : `${props.exerciseCount} ex · ${props.totalWorkingSets} sets`}
        </Text>
      </HStack>

      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[padding({ horizontal: 14, vertical: 10 })]}
      >
        {visibleExercises.map((ex, idx) => (
          <HStack
            key={idx}
            alignment="center"
            spacing={8}
            modifiers={[
              padding({ horizontal: 12, vertical: 8 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 12 })),
            ]}
          >
            <VStack alignment="leading" spacing={2}>
              <Text
                modifiers={[
                  font({ size: 12, weight: 'bold' }),
                  foregroundStyle(primaryText),
                  lineLimit(1),
                ]}
              >
                {`${idx + 1}. ${ex.name}`}
              </Text>
              <Text
                modifiers={[
                  font({ size: 11, weight: 'medium' }),
                  foregroundStyle(secondaryText),
                  lineLimit(1),
                ]}
              >
                {ex.detail}
              </Text>
            </VStack>
            <Spacer />
            <Text
              modifiers={[
                font({ size: 11, weight: 'bold' }),
                foregroundStyle(accentText),
                padding({ horizontal: 8, vertical: 4 }),
                background(subtlePillBg, shapes.capsule()),
              ]}
            >
              {ex.restLabel}
            </Text>
          </HStack>
        ))}
      </VStack>

      <Spacer />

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
          {`Cycle ${cycleRatioLabel}`}
        </Text>
        <Spacer />
        <Link destination={startUrl}>
          <Text
            modifiers={[
              font({ size: 11, weight: 'bold' }),
              foregroundStyle(pillText),
              padding({ horizontal: 10, vertical: 5 }),
              background(pillBg, shapes.capsule()),
            ]}
          >
            {props.isRestDay ? 'Open BERZERK →' : 'Start Workout →'}
          </Text>
        </Link>
      </HStack>
    </VStack>
  );
};

export const BerzerkNextUpWidget = createWidget<BerzerkWidgetSnapshot>(
  'BerzerkNextUpWidget',
  BerzerkNextUpWidgetLayout,
  FALLBACK_WIDGET_SNAPSHOT
);
