export const skins = [
  "Prime Vandal",
  "Reaver Sheriff",
  "Oni Phantom",
  "Oni Guardian",
  "Oni Shorty",
  "Oni Bucky",
  "Oni Claw",
  "Kuronami Vandal",
  "Ion Sheriff",
  "Gaia's Vengeance Vandal",
  "Magepunk Ghost",
  "Recon Phantom",
  "Sovereign Ghost",
  "Neptune Vandal",
  "Reaver Operator",
  "Origin Vandal",
  "Prime Spectre",
  "Ion Phantom",
  "Radiant Crisis 001 Phantom",
];
export const price = (name: string) =>
  name === "Oni Claw" ? 3550 : name.startsWith("Kuronami") ? 2375 : 1775;
export function offers(time: number) {
  const day = Math.floor(time / 86400000);
  const daily = Array.from(
    { length: 4 },
    (_, i) => skins[(day * 5 + i) % skins.length],
  );
  const night = skins
    .filter((s) => !daily.includes(s) && price(s) === 1775)
    .slice(0, 6);
  return { daily, night, day };
}
export function matches(time: number, list: string[]) {
  const { daily, night } = offers(time);
  return [...daily, ...night].filter((s) => list.includes(s));
}
