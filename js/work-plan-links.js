export function groupWorkPlansByMeasurementId(measurements, workPlans) {
  const measurementIds = new Set(
    measurements
      .map((measurement) => measurement.id)
      .filter((id) => id !== null && id !== undefined && id !== '')
      .map(String),
  );
  const plansByMeasurementId = new Map();
  const unlinkedPlans = [];

  for (const plan of workPlans) {
    const inventoryMeasurementId = plan.tree?.inventoryMeasurementId;
    const measurementId = inventoryMeasurementId === null
      || inventoryMeasurementId === undefined
      || inventoryMeasurementId === ''
      ? ''
      : String(inventoryMeasurementId);
    if (!measurementId || !measurementIds.has(measurementId)) {
      unlinkedPlans.push(plan);
      continue;
    }

    const associatedPlans = plansByMeasurementId.get(measurementId) ?? [];
    associatedPlans.push(plan);
    plansByMeasurementId.set(measurementId, associatedPlans);
  }

  return { plansByMeasurementId, unlinkedPlans };
}
