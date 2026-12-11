import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';
import {
  VStack,
  HStack,
  Text,
  Spacer,
  ProgressView,
} from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  background,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  padding,
  progressViewStyle,
  shapes,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import type { BerzerkRestActivityProps } from './liveActivityTypes';

const BerzerkRestLiveActivityLayout = (
  props: BerzerkRestActivityProps,
  _environment: LiveActivityEnvironment
) => {
  'widget';

  const accent = props.accentHex || '#FF2E43';
  const bgTint = props.bgHex || '#0A0D13';
  const secondary = props.secondaryHex || '#3B82FF';
  const resting =
    Boolean(props.isResting) &&
    props.restEndsAtMs > props.restStartedAtMs;
  const restInterval = {
    lower: new Date(props.restStartedAtMs || Date.now()),
    upper: new Date(props.restEndsAtMs || Date.now() + 1000),
  };
  const workoutStartDate = new Date(props.workoutStartedAtMs || Date.now());
  const workoutTitle = (props.workoutName || 'BERZERK').toUpperCase();
  const exerciseTitle = (props.exerciseName || workoutTitle).toUpperCase();
  const setLabel = (props.setLabel || '').toUpperCase();

  if (resting) {
    return {
      compactLeading: (
        <Text
          modifiers={[
            font({ size: 11, weight: 'heavy', design: 'monospaced' }),
            foregroundStyle(accent),
            padding({ leading: 4 }),
            lineLimit(1),
          ]}
        >
          REST
        </Text>
      ),
      compactTrailing: (
        <Text
          timerInterval={restInterval}
          countsDown
          modifiers={[
            font({ size: 12, weight: 'bold', design: 'monospaced' }),
            foregroundStyle(accent),
            frame({ maxWidth: 42, alignment: 'trailing' }),
            padding({ trailing: 2 }),
            lineLimit(1),
          ]}
        />
      ),
      minimal: (
        <ProgressView
          timerInterval={restInterval}
          countsDown={false}
          modifiers={[progressViewStyle('circular'), tint(accent)]}
        />
      ),
      expandedLeading: (
        <VStack
          alignment="leading"
          spacing={2}
          modifiers={[padding({ leading: 8, top: 2 })]}
        >
          <Text
            modifiers={[
              font({ size: 9, weight: 'heavy', design: 'monospaced' }),
              foregroundStyle(accent),
              lineLimit(1),
            ]}
          >
            REST INTERVAL
          </Text>
          <Text
            modifiers={[
              font({ size: 13, weight: 'heavy' }),
              foregroundStyle('#F2F5FA'),
              lineLimit(1),
            ]}
          >
            {exerciseTitle}
          </Text>
        </VStack>
      ),
      expandedTrailing: (
        <Text
          timerInterval={restInterval}
          countsDown
          modifiers={[
            font({ size: 20, weight: 'heavy', design: 'monospaced' }),
            foregroundStyle(accent),
            frame({ maxWidth: 76, alignment: 'trailing' }),
            padding({ trailing: 8, top: 2 }),
            lineLimit(1),
          ]}
        />
      ),
      expandedBottom: (
        <VStack
          alignment="leading"
          spacing={6}
          modifiers={[padding({ horizontal: 8, top: 4, bottom: 2 })]}
        >
          <ProgressView
            timerInterval={restInterval}
            countsDown={false}
            modifiers={[progressViewStyle('linear'), tint(accent)]}
          />
          <HStack alignment="center">
            <Text
              modifiers={[
                font({ size: 10, weight: 'bold', design: 'monospaced' }),
                foregroundStyle('#99A6BF'),
                lineLimit(1),
              ]}
            >
              {setLabel || workoutTitle}
            </Text>
            <Spacer />
            <Text
              date={workoutStartDate}
              dateStyle="timer"
              modifiers={[
                font({ size: 10, weight: 'bold', design: 'monospaced' }),
                foregroundStyle('#99A6BF'),
                frame({ maxWidth: 56, alignment: 'trailing' }),
                lineLimit(1),
              ]}
            />
          </HStack>
        </VStack>
      ),
      banner: (
        <HStack
          alignment="center"
          spacing={12}
          modifiers={[
            padding({ horizontal: 16, vertical: 14 }),
            activityBackgroundTint(bgTint),
          ]}
        >
          {/* Left Cockpit Racing Stripe */}
          <VStack
            modifiers={[
              frame({ width: 3, height: 54 }),
              background(accent, shapes.roundedRectangle({ cornerRadius: 1.5 })),
            ]}
          >
            <Spacer />
          </VStack>

          <VStack alignment="leading" spacing={7}>
            <HStack alignment="center">
              <Text
                modifiers={[
                  font({ size: 9, weight: 'heavy', design: 'monospaced' }),
                  foregroundStyle(accent),
                  lineLimit(1),
                ]}
              >
                BERZERK · REST INTERVAL
              </Text>
              <Spacer />
              <Text
                modifiers={[
                  font({ size: 10, weight: 'bold', design: 'monospaced' }),
                  foregroundStyle('#99A6BF'),
                  lineLimit(1),
                ]}
              >
                {setLabel || workoutTitle}
              </Text>
            </HStack>

            <HStack alignment="center" spacing={10}>
              <Text
                modifiers={[
                  font({ size: 15, weight: 'heavy' }),
                  foregroundStyle('#F2F5FA'),
                  lineLimit(1),
                ]}
              >
                {exerciseTitle}
              </Text>
              <Spacer />
              <Text
                timerInterval={restInterval}
                countsDown
                modifiers={[
                  font({ size: 22, weight: 'heavy', design: 'monospaced' }),
                  foregroundStyle(accent),
                  frame({ maxWidth: 94, alignment: 'trailing' }),
                  lineLimit(1),
                ]}
              />
            </HStack>

            <ProgressView
              timerInterval={restInterval}
              countsDown={false}
              modifiers={[progressViewStyle('linear'), tint(accent)]}
            />
          </VStack>
        </HStack>
      ),
    };
  }

  // Whole-Workout active lifting state (between rest timers)
  return {
    compactLeading: (
      <Text
        modifiers={[
          font({ size: 10, weight: 'heavy', design: 'monospaced' }),
          foregroundStyle(accent),
          padding({ leading: 4 }),
          lineLimit(1),
        ]}
      >
        LIVE
      </Text>
    ),
    compactTrailing: (
      <Text
        date={workoutStartDate}
        dateStyle="timer"
        modifiers={[
          font({ size: 12, weight: 'bold', design: 'monospaced' }),
          foregroundStyle('#F2F5FA'),
          frame({ maxWidth: 44, alignment: 'trailing' }),
          padding({ trailing: 2 }),
          lineLimit(1),
        ]}
      />
    ),
    minimal: (
      <Text
        modifiers={[
          font({ size: 10, weight: 'heavy', design: 'monospaced' }),
          foregroundStyle(accent),
        ]}
      >
        BZ
      </Text>
    ),
    expandedLeading: (
      <VStack
        alignment="leading"
        spacing={2}
        modifiers={[padding({ leading: 8, top: 2 })]}
      >
        <Text
          modifiers={[
            font({ size: 9, weight: 'heavy', design: 'monospaced' }),
            foregroundStyle(accent),
            lineLimit(1),
          ]}
        >
          BERZERK · LIVE
        </Text>
        <Text
          modifiers={[
            font({ size: 14, weight: 'heavy' }),
            foregroundStyle('#F2F5FA'),
            lineLimit(1),
          ]}
        >
          {workoutTitle}
        </Text>
      </VStack>
    ),
    expandedTrailing: (
      <Text
        date={workoutStartDate}
        dateStyle="timer"
        modifiers={[
          font({ size: 18, weight: 'heavy', design: 'monospaced' }),
          foregroundStyle('#F2F5FA'),
          frame({ maxWidth: 74, alignment: 'trailing' }),
          padding({ trailing: 8, top: 2 }),
          lineLimit(1),
        ]}
      />
    ),
    expandedBottom: (
      <HStack
        alignment="center"
        modifiers={[padding({ horizontal: 8, top: 4, bottom: 2 })]}
      >
        <Text
          modifiers={[
            font({ size: 11, weight: 'bold', design: 'monospaced' }),
            foregroundStyle('#99A6BF'),
            lineLimit(1),
          ]}
        >
          {exerciseTitle}
        </Text>
        <Spacer />
        {setLabel ? (
          <Text
            modifiers={[
              font({ size: 10, weight: 'bold', design: 'monospaced' }),
              foregroundStyle(secondary),
              lineLimit(1),
            ]}
          >
            {setLabel}
          </Text>
        ) : null}
      </HStack>
    ),
    banner: (
      <HStack
        alignment="center"
        spacing={12}
        modifiers={[
          padding({ horizontal: 16, vertical: 14 }),
          activityBackgroundTint(bgTint),
        ]}
      >
        {/* Left Cockpit Racing Stripe */}
        <VStack
          modifiers={[
            frame({ width: 3, height: 48 }),
            background(accent, shapes.roundedRectangle({ cornerRadius: 1.5 })),
          ]}
        >
          <Spacer />
        </VStack>

        <VStack alignment="leading" spacing={6}>
          <HStack alignment="center">
            <Text
              modifiers={[
                font({ size: 9, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(accent),
                lineLimit(1),
              ]}
            >
              BERZERK · SESSION ACTIVE
            </Text>
            <Spacer />
            {setLabel ? (
              <Text
                modifiers={[
                  font({ size: 10, weight: 'bold', design: 'monospaced' }),
                  foregroundStyle(secondary),
                  lineLimit(1),
                ]}
              >
                {setLabel}
              </Text>
            ) : null}
          </HStack>

          <HStack alignment="center" spacing={10}>
            <VStack alignment="leading" spacing={2}>
              <Text
                modifiers={[
                  font({ size: 15, weight: 'heavy' }),
                  foregroundStyle('#F2F5FA'),
                  lineLimit(1),
                ]}
              >
                {workoutTitle}
              </Text>
              <Text
                modifiers={[
                  font({ size: 11, weight: 'semibold', design: 'monospaced' }),
                  foregroundStyle('#99A6BF'),
                  lineLimit(1),
                ]}
              >
                {exerciseTitle}
              </Text>
            </VStack>
            <Spacer />
            <Text
              date={workoutStartDate}
              dateStyle="timer"
              modifiers={[
                font({ size: 20, weight: 'heavy', design: 'monospaced' }),
                foregroundStyle(accent),
                frame({ maxWidth: 92, alignment: 'trailing' }),
                lineLimit(1),
              ]}
            />
          </HStack>
        </VStack>
      </HStack>
    ),
  };
};

export const BerzerkRestLiveActivity = createLiveActivity<BerzerkRestActivityProps>(
  'BerzerkRestLiveActivity',
  BerzerkRestLiveActivityLayout
);
