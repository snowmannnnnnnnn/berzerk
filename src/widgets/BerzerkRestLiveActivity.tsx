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
  labelsHidden,
  lineLimit,
  monospacedDigit,
  padding,
  progressViewStyle,
  shapes,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import type { BerzerkRestActivityProps } from './liveActivityTypes';

const BerzerkRestLiveActivityLayout = (
  props: BerzerkRestActivityProps,
  environment: LiveActivityEnvironment
) => {
  'widget';

  const accent = props.accentHex || '#FF2E43';
  const bgTint = props.bgHex || '#0A0D13';
  const secondary = props.secondaryHex || '#3B82FF';
  const readyGreen = '#22D97A';
  const hasRestRange =
    Boolean(props.isResting) &&
    props.restEndsAtMs > props.restStartedAtMs;
  const isStale = Boolean(environment?.isStale);
  const isDimmed = Boolean(environment?.isLuminanceReduced);
  const resting = hasRestRange && !isStale;
  const restFinished = hasRestRange && isStale;

  const restInterval = {
    lower: new Date(props.restStartedAtMs || Date.now()),
    upper: new Date(props.restEndsAtMs || Date.now() + 1000),
  };
  const workoutStartDate = new Date(props.workoutStartedAtMs || Date.now());
  const workoutTitle = (props.workoutName || 'BERZERK').toUpperCase();
  const exerciseTitle = (props.exerciseName || workoutTitle).toUpperCase();
  const setLabel = (props.setLabel || '').toUpperCase();

  // State 1: Active rest countdown
  if (resting) {
    return {
      compactLeading: (
        <Text
          modifiers={[
            font({ size: 11, weight: 'heavy', design: 'rounded' }),
            foregroundStyle(accent),
            padding({ leading: 4 }),
            lineLimit(1),
          ]}
        >
          REST
        </Text>
      ),
      compactTrailing: isDimmed ? (
        <Text
          modifiers={[
            font({ size: 12, weight: 'bold', design: 'rounded' }),
            foregroundStyle(accent),
            frame({ maxWidth: 52, alignment: 'trailing' }),
            padding({ trailing: 4 }),
            lineLimit(1),
          ]}
        >
          ...
        </Text>
      ) : (
        <Text
          timerInterval={restInterval}
          countsDown={true}
          modifiers={[
            font({ size: 12, weight: 'bold', design: 'rounded' }),
            monospacedDigit(),
            foregroundStyle(accent),
            frame({ maxWidth: 52, alignment: 'trailing' }),
            padding({ trailing: 4 }),
            lineLimit(1),
          ]}
        />
      ),
      // Crisp text-only minimal badge (avoids SwiftUI circular ProgressView drawing
      // an auto-generated timer label directly over the ring)
      minimal: (
        <Text
          modifiers={[
            font({ size: 9, weight: 'heavy', design: 'rounded' }),
            foregroundStyle(accent),
            lineLimit(1),
          ]}
        >
          REST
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
      expandedTrailing: isDimmed ? (
        <Text
          modifiers={[
            font({ size: 14, weight: 'heavy', design: 'rounded' }),
            foregroundStyle(accent),
            frame({ maxWidth: 80, alignment: 'trailing' }),
            padding({ trailing: 8, top: 2 }),
            lineLimit(1),
          ]}
        >
          RESTING
        </Text>
      ) : (
        <Text
          timerInterval={restInterval}
          countsDown={true}
          modifiers={[
            font({ size: 20, weight: 'heavy', design: 'rounded' }),
            monospacedDigit(),
            foregroundStyle(accent),
            frame({ maxWidth: 80, alignment: 'trailing' }),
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
          {!isDimmed ? (
            <ProgressView
              timerInterval={restInterval}
              countsDown={true}
              modifiers={[progressViewStyle('linear'), tint(accent), labelsHidden()]}
            />
          ) : null}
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
            {!isDimmed ? (
              <Text
                date={workoutStartDate}
                dateStyle="timer"
                modifiers={[
                  font({ size: 10, weight: 'bold', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle('#99A6BF'),
                  frame({ maxWidth: 56, alignment: 'trailing' }),
                  lineLimit(1),
                ]}
              />
            ) : null}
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
              {isDimmed ? (
                <Text
                  modifiers={[
                    font({ size: 14, weight: 'heavy', design: 'rounded' }),
                    foregroundStyle(accent),
                    frame({ maxWidth: 94, alignment: 'trailing' }),
                    lineLimit(1),
                  ]}
                >
                  RESTING
                </Text>
              ) : (
                <Text
                  timerInterval={restInterval}
                  countsDown={true}
                  modifiers={[
                    font({ size: 22, weight: 'heavy', design: 'rounded' }),
                    monospacedDigit(),
                    foregroundStyle(accent),
                    frame({ maxWidth: 94, alignment: 'trailing' }),
                    lineLimit(1),
                  ]}
                />
              )}
            </HStack>

            {!isDimmed ? (
              <ProgressView
                timerInterval={restInterval}
                countsDown={true}
                modifiers={[progressViewStyle('linear'), tint(accent), labelsHidden()]}
              />
            ) : null}
          </VStack>
        </HStack>
      ),
    };
  }

  // State 2: Rest countdown finished while app was backgrounded (staleDate reached)
  if (restFinished) {
    return {
      compactLeading: (
        <Text
          modifiers={[
            font({ size: 10, weight: 'heavy', design: 'rounded' }),
            foregroundStyle(readyGreen),
            padding({ leading: 4 }),
            lineLimit(1),
          ]}
        >
          READY
        </Text>
      ),
      compactTrailing: (
        <Text
          modifiers={[
            font({ size: 11, weight: 'heavy', design: 'rounded' }),
            foregroundStyle(readyGreen),
            padding({ trailing: 4 }),
            lineLimit(1),
          ]}
        >
          GO
        </Text>
      ),
      minimal: (
        <Text
          modifiers={[
            font({ size: 10, weight: 'heavy', design: 'rounded' }),
            foregroundStyle(readyGreen),
            lineLimit(1),
          ]}
        >
          GO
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
              foregroundStyle(readyGreen),
              lineLimit(1),
            ]}
          >
            REST COMPLETE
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
          modifiers={[
            font({ size: 15, weight: 'heavy', design: 'rounded' }),
            foregroundStyle(readyGreen),
            padding({ trailing: 8, top: 2 }),
            lineLimit(1),
          ]}
        >
          NEXT SET
        </Text>
      ),
      expandedBottom: (
        <HStack
          alignment="center"
          modifiers={[padding({ horizontal: 8, top: 4, bottom: 2 })]}
        >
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
            modifiers={[
              font({ size: 10, weight: 'bold', design: 'monospaced' }),
              foregroundStyle(readyGreen),
              lineLimit(1),
            ]}
          >
            TAP TO RETURN
          </Text>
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
          <VStack
            modifiers={[
              frame({ width: 3, height: 48 }),
              background(readyGreen, shapes.roundedRectangle({ cornerRadius: 1.5 })),
            ]}
          >
            <Spacer />
          </VStack>

          <VStack alignment="leading" spacing={5}>
            <HStack alignment="center">
              <Text
                modifiers={[
                  font({ size: 9, weight: 'heavy', design: 'monospaced' }),
                  foregroundStyle(readyGreen),
                  lineLimit(1),
                ]}
              >
                BERZERK · REST COMPLETE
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
                modifiers={[
                  font({ size: 14, weight: 'heavy', design: 'rounded' }),
                  foregroundStyle(readyGreen),
                  lineLimit(1),
                ]}
              >
                TIME TO LIFT
              </Text>
            </HStack>
          </VStack>
        </HStack>
      ),
    };
  }

  // State 3: Whole-Workout active lifting state (between rest timers)
  return {
    compactLeading: (
      <Text
        modifiers={[
          font({ size: 10, weight: 'heavy', design: 'rounded' }),
          foregroundStyle(accent),
          padding({ leading: 4 }),
          lineLimit(1),
        ]}
      >
        LIVE
      </Text>
    ),
    compactTrailing: isDimmed ? (
      <Text
        modifiers={[
          font({ size: 10, weight: 'bold', design: 'rounded' }),
          foregroundStyle('#99A6BF'),
          frame({ maxWidth: 52, alignment: 'trailing' }),
          padding({ trailing: 4 }),
          lineLimit(1),
        ]}
      >
        ON
      </Text>
    ) : (
      <Text
        date={workoutStartDate}
        dateStyle="timer"
        modifiers={[
          font({ size: 12, weight: 'bold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle('#F2F5FA'),
          frame({ maxWidth: 52, alignment: 'trailing' }),
          padding({ trailing: 4 }),
          lineLimit(1),
        ]}
      />
    ),
    minimal: (
      <Text
        modifiers={[
          font({ size: 10, weight: 'heavy', design: 'rounded' }),
          foregroundStyle(accent),
          lineLimit(1),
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
    expandedTrailing: isDimmed ? (
      <Text
        modifiers={[
          font({ size: 13, weight: 'heavy', design: 'rounded' }),
          foregroundStyle('#99A6BF'),
          frame({ maxWidth: 78, alignment: 'trailing' }),
          padding({ trailing: 8, top: 2 }),
          lineLimit(1),
        ]}
      >
        ACTIVE
      </Text>
    ) : (
      <Text
        date={workoutStartDate}
        dateStyle="timer"
        modifiers={[
          font({ size: 18, weight: 'heavy', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle('#F2F5FA'),
          frame({ maxWidth: 78, alignment: 'trailing' }),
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
            {isDimmed ? (
              <Text
                modifiers={[
                  font({ size: 14, weight: 'heavy', design: 'rounded' }),
                  foregroundStyle('#99A6BF'),
                  frame({ maxWidth: 92, alignment: 'trailing' }),
                  lineLimit(1),
                ]}
              >
                ACTIVE
              </Text>
            ) : (
              <Text
                date={workoutStartDate}
                dateStyle="timer"
                modifiers={[
                  font({ size: 20, weight: 'heavy', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle(accent),
                  frame({ maxWidth: 92, alignment: 'trailing' }),
                  lineLimit(1),
                ]}
              />
            )}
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
