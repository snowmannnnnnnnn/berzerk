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
  font,
  foregroundStyle,
  frame,
  lineLimit,
  padding,
  progressViewStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import type { BerzerkRestActivityProps } from './liveActivityTypes';

const BerzerkRestLiveActivityLayout = (
  props: BerzerkRestActivityProps,
  _environment: LiveActivityEnvironment
) => {
  'widget';

  const accent = props.accentHex || '#91A8C0';
  const resting =
    Boolean(props.isResting) &&
    props.restEndsAtMs > props.restStartedAtMs;
  const restInterval = {
    lower: new Date(props.restStartedAtMs || Date.now()),
    upper: new Date(props.restEndsAtMs || Date.now() + 1000),
  };
  const workoutStartDate = new Date(props.workoutStartedAtMs || Date.now());
  const workoutTitle = props.workoutName || 'BERZERK';
  const exerciseTitle = props.exerciseName || workoutTitle;
  const setLabel = props.setLabel || '';

  if (resting) {
    return {
      compactLeading: (
        <Text
          modifiers={[
            font({ size: 11, weight: 'heavy' }),
            foregroundStyle(accent),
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
            font({ size: 12, weight: 'bold', design: 'rounded' }),
            foregroundStyle(accent),
            frame({ maxWidth: 54, alignment: 'trailing' }),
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
        <VStack alignment="leading" spacing={2}>
          <Text
            modifiers={[
              font({ size: 10, weight: 'heavy' }),
              foregroundStyle(accent),
              lineLimit(1),
            ]}
          >
            RESTING
          </Text>
          <Text
            modifiers={[
              font({ size: 13, weight: 'bold' }),
              foregroundStyle('#FFFFFF'),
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
            font({ size: 22, weight: 'heavy', design: 'rounded' }),
            foregroundStyle(accent),
            frame({ maxWidth: 88, alignment: 'trailing' }),
            lineLimit(1),
          ]}
        />
      ),
      expandedBottom: (
        <VStack alignment="leading" spacing={6} modifiers={[padding({ top: 4 })]}>
          <ProgressView
            timerInterval={restInterval}
            countsDown={false}
            modifiers={[progressViewStyle('linear'), tint(accent)]}
          />
          <HStack alignment="center">
            <Text
              modifiers={[
                font({ size: 11, weight: 'semibold' }),
                foregroundStyle('#A1A8B4'),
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
                font({ size: 11, weight: 'semibold', design: 'rounded' }),
                foregroundStyle('#A1A8B4'),
                frame({ maxWidth: 68, alignment: 'trailing' }),
                lineLimit(1),
              ]}
            />
          </HStack>
        </VStack>
      ),
      banner: (
        <VStack
          alignment="leading"
          spacing={8}
          modifiers={[
            padding({ horizontal: 16, vertical: 14 }),
            activityBackgroundTint('#14161B'),
          ]}
        >
          <HStack alignment="center">
            <Text
              modifiers={[
                font({ size: 10, weight: 'heavy' }),
                foregroundStyle(accent),
                lineLimit(1),
              ]}
            >
              BERZERK · RESTING
            </Text>
            <Spacer />
            <Text
              modifiers={[
                font({ size: 11, weight: 'semibold' }),
                foregroundStyle('#A1A8B4'),
                lineLimit(1),
              ]}
            >
              {setLabel || workoutTitle}
            </Text>
          </HStack>

          <HStack alignment="center" spacing={10}>
            <Text
              modifiers={[
                font({ size: 16, weight: 'heavy' }),
                foregroundStyle('#FFFFFF'),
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
                font({ size: 22, weight: 'heavy', design: 'rounded' }),
                foregroundStyle(accent),
                frame({ maxWidth: 90, alignment: 'trailing' }),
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
      ),
    };
  }

  // Whole-Workout active lifting state (between rest timers)
  return {
    compactLeading: (
      <Text
        modifiers={[
          font({ size: 11, weight: 'heavy' }),
          foregroundStyle(accent),
          lineLimit(1),
        ]}
      >
        LIFT
      </Text>
    ),
    compactTrailing: (
      <Text
        date={workoutStartDate}
        dateStyle="timer"
        modifiers={[
          font({ size: 12, weight: 'bold', design: 'rounded' }),
          foregroundStyle('#FFFFFF'),
          frame({ maxWidth: 56, alignment: 'trailing' }),
          lineLimit(1),
        ]}
      />
    ),
    minimal: (
      <Text
        modifiers={[
          font({ size: 10, weight: 'heavy' }),
          foregroundStyle(accent),
        ]}
      >
        BZ
      </Text>
    ),
    expandedLeading: (
      <VStack alignment="leading" spacing={2}>
        <Text
          modifiers={[
            font({ size: 10, weight: 'heavy' }),
            foregroundStyle(accent),
            lineLimit(1),
          ]}
        >
          BERZERK
        </Text>
        <Text
          modifiers={[
            font({ size: 14, weight: 'heavy' }),
            foregroundStyle('#FFFFFF'),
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
          font({ size: 18, weight: 'heavy', design: 'rounded' }),
          foregroundStyle('#FFFFFF'),
          frame({ maxWidth: 82, alignment: 'trailing' }),
          lineLimit(1),
        ]}
      />
    ),
    expandedBottom: (
      <HStack alignment="center" modifiers={[padding({ top: 4 })]}>
        <Text
          modifiers={[
            font({ size: 12, weight: 'semibold' }),
            foregroundStyle('#C7CDD6'),
            lineLimit(1),
          ]}
        >
          {exerciseTitle}
        </Text>
        <Spacer />
        {setLabel ? (
          <Text
            modifiers={[
              font({ size: 11, weight: 'bold' }),
              foregroundStyle(accent),
              lineLimit(1),
            ]}
          >
            {setLabel}
          </Text>
        ) : null}
      </HStack>
    ),
    banner: (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[
          padding({ horizontal: 16, vertical: 14 }),
          activityBackgroundTint('#14161B'),
        ]}
      >
        <HStack alignment="center">
          <Text
            modifiers={[
              font({ size: 10, weight: 'heavy' }),
              foregroundStyle(accent),
              lineLimit(1),
            ]}
          >
            BERZERK · WORKOUT ACTIVE
          </Text>
          <Spacer />
          {setLabel ? (
            <Text
              modifiers={[
                font({ size: 11, weight: 'bold' }),
                foregroundStyle('#A1A8B4'),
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
                font({ size: 16, weight: 'heavy' }),
                foregroundStyle('#FFFFFF'),
                lineLimit(1),
              ]}
            >
              {workoutTitle}
            </Text>
            <Text
              modifiers={[
                font({ size: 12, weight: 'medium' }),
                foregroundStyle('#C7CDD6'),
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
              font({ size: 20, weight: 'heavy', design: 'rounded' }),
              foregroundStyle(accent),
              frame({ maxWidth: 88, alignment: 'trailing' }),
              lineLimit(1),
            ]}
          />
        </HStack>
      </VStack>
    ),
  };
};

export const BerzerkRestLiveActivity = createLiveActivity<BerzerkRestActivityProps>(
  'BerzerkRestLiveActivity',
  BerzerkRestLiveActivityLayout
);
