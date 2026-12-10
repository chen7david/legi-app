export type MinorUnits = number & { readonly __brand: "MinorUnits" };

export function minorUnits(value: number): MinorUnits {
  if (!Number.isSafeInteger(value)) {
    throw new Error("Money must be a safe integer in minor units");
  }
  return value as MinorUnits;
}

export function sumMinorUnits(values: readonly MinorUnits[]): MinorUnits {
  const total = values.reduce((sum, value) => sum + value, 0);
  return minorUnits(total);
}
