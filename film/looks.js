const open = { L: [[.35, -.85, .35], [.55, .05, .8], [.5, .25, .8]], R: [[-.35, -.85, .35], [-.55, .05, .8], [-.5, .25, .8]] };
const shy = { L: [[.18, -1, .12], [-.25, -.35, .9], [-.6, -.2, .7]], R: [[-.18, -1, .12], [.25, -.35, .9], [.6, -.2, .7]], lean: .1 };
const hold = { L: [[.62, -.35, .62], [-.62, .72, .25], [-.45, .5, .55]], R: [[-.62, -.35, .62], [.62, .72, .25], [.45, .5, .55]] };
const easy = { L: [[.3, -.9, .25], [.1, -.35, .9], [.0, .1, 1]], R: [[-.3, -.9, .25], [-.45, .35, .8], [-.4, .5, .7]] };
export const LOOKS = {
  stageside: { scene: 'liveset', level: 3, at: [.1, -.6], on: 0, sky: 1.2, rim: [4.5, 2, 4, -4, '#9cc4ff'], spot: [3, -2.5, 4, 1.2, '#fff1df'], cam: [-1.15, 1.5, .55, .55, 1.42, -2.2, 46], pose: { eye: [-.6, 1.5, -7], ...open } },
  off: { scene: 'liveset', level: 3, at: [.1, -.2], alone: 1, bg: '#070b1c', held: [.03, .02, .09], sky: .7, key: .4, rim: [5, 2, 3, 3, '#6aa8ff'], spot: [2.6, -1.8, 3, -3, '#fff1df'], cam: [-.45, 1.5, -1.75, .1, 1.38, -.2, 40], pose: { eye: [-1.5, 1.75, -4], ...easy } },
  hallnew: { scene: 'lesson', level: 0, at: [0, .1], cam: [.75, 1.8, 1.25, -.05, 1.25, -3, 56], pose: { eye: [0, .9, -3], ...shy } },
  hall: { scene: 'lesson', level: 3, at: [0, .1], cam: [.75, 1.8, 1.25, -.05, 1.25, -3, 56], pose: { eye: [0, 1.4, -6], ...open } },
  grow: { scene: 'pitch', level: 3, at: [0, .5], grow: 5.2, bg: '#f3f5f9', cam: [2.1, 2.3, 3.1, .0, 1.0, -1.6, 50], pose: { eye: [0, 1.4, -4], ...open } },
  worn: { scene: 'pitch', level: 3, at: [0, .4], alone: 1, bg: '#f3f5f9', sky: 2.6, key: 1.6, cam: [.5, 1.63, -.3, 0, 1.6, .37, 32], pose: { eye: [0, 1.6, -4] } },
  puton: { scene: 'pitch', level: 3, at: [0, .4], alone: 1, bg: '#f3f5f9', sky: 2.6, key: 1.6, cam: [.55, 1.62, -1.0, 0, 1.52, .4, 34], pose: { eye: [0, 1.6, -4], ...hold } },
  nerves: { scene: 'pitch', level: 3, at: [0, .4], on: 0, alone: 1, bg: '#06080f', sky: .3, key: 0, rim: [4, -2, 2.4, 1.6, '#7fb4ff'], spot: [1.9, 1.6, 2.6, -1.2, '#ffe9d2'], cam: [.35, 1.6, -.75, .0, 1.55, .4, 30], pose: { eye: [.2, .9, -1], look: .9, ...shy } },
  behind: { scene: 'pitch', level: 3, at: [0, .5], cam: [.75, 1.85, 1.9, -.1, 1.2, -2, 48], pose: { eye: [-1.2, 1.3, -1.6], ...open } },
  front: { scene: 'pitch', level: 3, at: [0, .5], cam: [.9, 1.5, -1.5, 0, 1.3, .5, 44], pose: { eye: [-1.2, 1.3, -1.6], ...open } },
  stageback: { scene: 'liveset', level: 3, at: [.1, -.2], on: 0, rim: [2.5, 0, 6, -5, '#bcd6ff'], spot: [2.2, 1, 6, 3, '#fff'], cam: [.55, 1.35, 2.7, -.1, 1.25, -6, 48], pose: { eye: [0, 1.6, -8], ...open } },
  stagefront: { scene: 'liveset', level: 3, at: [.1, -.2], on: 0, rim: [2.5, 1, 4, 3, '#9cc4ff'], spot: [2.6, -1, 4, -4, '#fff4e4'], cam: [-.7, 1.35, -1.9, .1, 1.35, -.2, 42], pose: { eye: [0, 1.6, -8], ...open } }
};
