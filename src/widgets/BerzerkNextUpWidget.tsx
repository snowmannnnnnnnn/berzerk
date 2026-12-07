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
  const accent = props.accentHex || '#D7F36B';
  const deepLink = props.deepLinkUrl || 'berzerk://home';
  const safeTotal = props.cycleTotal > 0 ? props.cycleTotal : 1;
  const cycleRatio = Math.max(0, Math.min(1, props.cycleCompleted / safeTotal));
  const cycleRatioLabel = `${props.cycleCompleted}/${props.cycleTotal}`;
  const exercises = props.exercises || [];
  const dots = props.cycleDots || [false, false, false, false, false, false, false];
  const dayLetters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  if (family === 'accessoryCircular') {
    return (
      <VStack
        alignment="center"
        spacing={2}
        modifiers={[widgetURL(deepLink)]}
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
          widgetURL(deepLink),
        ]}
      >
        <HStack spacing={4}>
          <Text
            modifiers={[
              font({ size: 10, weight: 'heavy' }),
              foregroundStyle(accent),
            ]}
          >
            {props.isDeload ? 'DELOAD' : props.isRestDay ? 'RECOVERY' : 'NEXT UP'}
          </Text>
          <Spacer />
          <Text
            modifiers={[
              font({ size: 10, weight: 'semibold' }),
              foregroundStyle('#9CA3AF'),
            ]}
          >
            {props.weekLabel}
          </Text>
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
            foregroundStyle('#D1D5DB'),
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

    return (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[
          padding({ all: 14 }),
          containerBackground('#16181F', 'widget'),
          widgetURL(deepLink),
        ]}
      >
        <HStack alignment="center">
          <Text
            modifiers={[
              font({ size: 10, weight: 'heavy' }),
              foregroundStyle('#0E0F12'),
              padding({ horizontal: 8, vertical: 3 }),
              background(accent, shapes.capsule()),
            ]}
          >
            {props.badge}
          </Text>
          <Spacer />
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle('#9CA3AF'),
              lineLimit(1),
            ]}
          >
            {props.weekLabel}
          </Text>
        </HStack>

        <Spacer />

        <VStack alignment="leading" spacing={2}>
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle('#9CA3AF'),
              lineLimit(1),
            ]}
          >
            {props.dayLabel}
          </Text>
          <Text
            modifiers={[
              font({ size: 20, weight: 'heavy' }),
              foregroundStyle('#FFFFFF'),
              lineLimit(1),
            ]}
          >
            {props.title}
          </Text>
          <Text
            modifiers={[
              font({ size: 11, weight: 'medium' }),
              foregroundStyle('#C7CDD6'),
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
              foregroundStyle(accent),
            ]}
          >
            {`${cycleRatioLabel} cycle`}
          </Text>
          <Spacer />
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle('#FFFFFF'),
            ]}
          >
            {props.isRestDay ? 'View →' : 'Start →'}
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
        : 'Tap Start to open BERZERK');

    return (
      <VStack
        alignment="leading"
        spacing={10}
        modifiers={[
          padding({ all: 14 }),
          containerBackground('#16181F', 'widget'),
          widgetURL(deepLink),
        ]}
      >
        <HStack alignment="center" spacing={6}>
          <Text
            modifiers={[
              font({ size: 11, weight: 'heavy' }),
              foregroundStyle('#FFFFFF'),
            ]}
          >
            BERZERK
          </Text>
          {props.isDeload ? (
            <Text
              modifiers={[
                font({ size: 9, weight: 'heavy' }),
                foregroundStyle('#0E0F12'),
                padding({ horizontal: 6, vertical: 2 }),
                background('#9ED8F5', shapes.capsule()),
              ]}
            >
              DELOAD
            </Text>
          ) : null}
          <Spacer />
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle('#9CA3AF'),
              lineLimit(1),
            ]}
          >
            {`${cycleRatioLabel} · ${props.weekLabel}`}
          </Text>
        </HStack>

        <HStack
          alignment="center"
          spacing={10}
          modifiers={[
            padding({ horizontal: 12, vertical: 10 }),
            background('#23262E', shapes.roundedRectangle({ cornerRadius: 14 })),
          ]}
        >
          <VStack alignment="leading" spacing={3}>
            <HStack alignment="center" spacing={5}>
              <Circle
                modifiers={[
                  frame({ width: 7, height: 7 }),
                  foregroundStyle(accent),
                ]}
              />
              <Text
                modifiers={[
                  font({ size: 10, weight: 'bold' }),
                  foregroundStyle('#9CA3AF'),
                  lineLimit(1),
                ]}
              >
                {`${props.isRestDay ? 'RECOVERY' : 'NEXT UP'} · ${props.dayLabel}`}
              </Text>
            </HStack>

            <Text
              modifiers={[
                font({ size: 17, weight: 'heavy' }),
                foregroundStyle('#FFFFFF'),
                lineLimit(1),
              ]}
            >
              {props.title}
            </Text>

            <Text
              modifiers={[
                font({ size: 11, weight: 'medium' }),
                foregroundStyle('#C7CDD6'),
                lineLimit(1),
              ]}
            >
              {subtitleText}
            </Text>
          </VStack>

          <Spacer />

          <Text
            modifiers={[
              font({ size: 12, weight: 'bold' }),
              foregroundStyle('#0E0F12'),
              padding({ horizontal: 12, vertical: 7 }),
              background(accent, shapes.roundedRectangle({ cornerRadius: 10 })),
            ]}
          >
            {props.isRestDay ? 'Rest' : 'Start'}
          </Text>
        </HStack>

        <HStack alignment="center">
          {dayLetters.map((lbl, idx) => {
            const done = Boolean(dots[idx]);
            return (
              <HStack key={idx} alignment="center" spacing={4}>
                <Circle
                  modifiers={[
                    frame({ width: 8, height: 8 }),
                    foregroundStyle(done ? accent : '#343946'),
                  ]}
                />
                <Text
                  modifiers={[
                    font({ size: 10, weight: 'semibold' }),
                    foregroundStyle(done ? '#F4F5F7' : '#9CA3AF'),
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

  return (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[
        containerBackground('#16181F', 'widget'),
        widgetURL(deepLink),
      ]}
    >
      <HStack
        alignment="center"
        modifiers={[
          padding({ horizontal: 16, vertical: 13 }),
          background(accent),
        ]}
      >
        <VStack alignment="leading" spacing={2}>
          <Text
            modifiers={[
              font({ size: 10, weight: 'heavy' }),
              foregroundStyle('#0E0F12'),
              lineLimit(1),
            ]}
          >
            {`${props.isDeload ? 'DELOAD' : props.isRestDay ? 'RECOVERY' : 'NEXT UP'} · ${props.dayLabel} · ${props.weekLabel}`}
          </Text>
          <Text
            modifiers={[
              font({ size: 22, weight: 'heavy' }),
              foregroundStyle('#0E0F12'),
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
            foregroundStyle('#FFFFFF'),
            padding({ horizontal: 10, vertical: 5 }),
            background('#0E0F12', shapes.capsule()),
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
              background('#23262E', shapes.roundedRectangle({ cornerRadius: 12 })),
            ]}
          >
            <VStack alignment="leading" spacing={2}>
              <Text
                modifiers={[
                  font({ size: 12, weight: 'bold' }),
                  foregroundStyle('#FFFFFF'),
                  lineLimit(1),
                ]}
              >
                {`${idx + 1}. ${ex.name}`}
              </Text>
              <Text
                modifiers={[
                  font({ size: 11, weight: 'medium' }),
                  foregroundStyle('#9CA3AF'),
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
                foregroundStyle(accent),
                padding({ horizontal: 8, vertical: 4 }),
                background('#16181F', shapes.capsule()),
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
          background('#12141A'),
        ]}
      >
        <Text
          modifiers={[
            font({ size: 11, weight: 'medium' }),
            foregroundStyle('#9CA3AF'),
            lineLimit(1),
          ]}
        >
          {`Cycle ${cycleRatioLabel} · Tap to ${props.isRestDay ? 'open' : 'train'}`}
        </Text>
        <Spacer />
        <Text
          modifiers={[
            font({ size: 11, weight: 'bold' }),
            foregroundStyle(accent),
          ]}
        >
          {props.isRestDay ? 'Open BERZERK →' : 'Start Workout →'}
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
