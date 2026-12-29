/* One July night in a two-story house with one thermostat, worked out in three-minute steps, in degrees Fahrenheit.
   night({ filter, vent, shut, colder, attic }) gives, for every ten minutes from 9 pm to 7 am, each room's temperature and how hard the air conditioner runs.
   sun: heat through the walls. roof: heat through the ceiling. own: people, a fridge, a lamp. air: its share of the cool air. */
const ROOMS = {
  living:  { start: 73.5, sun: .108, roof: 0,    own: 2.646, air: .328 },
  hall:    { start: 73,   sun: .056, roof: 0,    own: .414,  air: .398 },
  kitchen: { start: 75,   sun: .117, roof: 0,    own: 4.073, air: .373 },
  landing: { start: 79.5, sun: 0,    roof: 0,    own: 0,     air: .131, up: true },
  kid:     { start: 80.5, sun: .13,  roof: .062, own: .609,  air: .23,  up: true },
  bed:     { start: 82,   sun: .029, roof: .052, own: .752,  air: .229, up: true }
}
const DOORWAYS = [['living', 'hall', .745], ['kitchen', 'hall', .745], ['hall', 'landing', .074], ['landing', 'kid', .276], ['landing', 'bed', .276]]
const COLD = 56, outdoors = h => 74 + 15 * Math.exp(-h / 4.2), underRoof = h => outdoors(h) + 6 + 27 * Math.exp(-h / 4.6)   // h: hours after 9 pm
function night({ filter, vent, shut, colder, attic } = {}) {
  const T = Object.fromEntries(Object.entries(ROOMS).map(([id, r]) => [id, r.start])), want = colder ? 68 : 72, log = [], dt = 1 / 20
  for (let step = 0; step <= 200; step++) {
    const h = step * dt, out = outdoors(h), roof = underRoof(h), run = Math.max(.12, Math.min(1, (T.hall - want) * 1.15 + .42)), change = {}, flow = {}
    for (const id in ROOMS) {
      const r = ROOMS[id]; let air = r.air * run * (filter ? 1 : .792 * (r.up ? .6 : 1))      // a gray filter starves the far end first
      if (id === 'bed') air *= (vent ? 1 : .7) * (shut ? .67 : 1)                              // air can't come in where it can't get out
      flow[id] = air; change[id] = r.sun * (out - T[id]) + r.roof * (attic ? .2 : 1) * (roof - T[id]) + r.own - air * (T[id] - COLD)
    }
    for (const [a, b, open] of DOORWAYS) { const f = open * (shut && b === 'bed' ? .254 : 1) * (T[b] - T[a]); change[a] += f; change[b] -= f }
    if (step % 10 === 0) log.push({ out, roof, run, flow, ...T })                             // one entry every half hour
    for (const id in T) T[id] += change[id] * dt
  }
  return log
}
