export interface PlateBreakdown {
  targetWeight: number;
  barWeight: number;
  weightPerSide: number;
  platesPerSide: { [plateWeight: number]: number };
  remainder: number;
  unit: 'kg' | 'lbs';
}

export const calculatePlates = (
  targetWeight: number,
  unit: 'kg' | 'lbs' = 'kg',
  barWeight: number = unit === 'kg' ? 20 : 45
): PlateBreakdown => {
  const availablePlates = unit === 'kg' ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5];

  if (targetWeight <= barWeight) {
    return {
      targetWeight,
      barWeight,
      weightPerSide: 0,
      platesPerSide: {},
      remainder: 0,
      unit,
    };
  }

  const netWeight = targetWeight - barWeight;
  const weightPerSide = netWeight / 2;
  let remainingPerSide = weightPerSide;
  const platesCount: { [plateWeight: number]: number } = {};

  for (const plate of availablePlates) {
    if (remainingPerSide >= plate) {
      const count = Math.floor(remainingPerSide / plate);
      platesCount[plate] = count;
      remainingPerSide = Math.round((remainingPerSide - count * plate) * 100) / 100;
    }
  }

  return {
    targetWeight,
    barWeight,
    weightPerSide,
    platesPerSide: platesCount,
    remainder: remainingPerSide * 2,
    unit,
  };
};
