export interface StrudelExample {
  name: string
  code: string
}

export const STRUDEL_EXAMPLES: readonly StrudelExample[] = [
  {
    name: 'Drum machine',
    code: `setcpm(128 / 4)

stack(
  sound("bd*4").gain(0.9),
  sound("~ sd").gain(0.75),
  sound("hh*8").gain("0.35 0.2")
).bank("RolandTR909")`,
  },
  {
    name: 'Polyrhythmic melody',
    code: `note("<c3 eb3 g3 bb3>*2")
  .sound("sawtooth")
  .lpf(sine.range(500, 1800).slow(8))
  .decay(0.2)
  .room(0.25)`,
  },
  {
    name: 'Euclidean groove',
    code: `stack(
  sound("bd(3,8)"),
  sound("sd(2,8,1)"),
  sound("hh(5,8)").gain(0.35)
).fast(1.25)`,
  },
]
