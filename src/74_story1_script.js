'use strict';
/* ===== STORY MODE: "Nobody's Car", told through KZRO 88.8 =====
   You roll into the county in the slowest car there is (a Warden SUV) and take the regions from the crews one by one. DJ Static (pirate radio, KZRO 88.8) narrates everything;
   Margo (the gas station on the coast) is your mentor; Jules Marrow (a beat-up Kestrel S) is the rival who has been trying for three years.
   A CHAPTER is a list of steps: SCENES (the car stops, letterbox bars, the camera cuts between shots, dialogue line by line; tap to go on, SKIP to skip) and EVENTS (a gold beam on the map:
   drive into it and a card offers it; the story's own races / time trials / escapes, run by the event code with named racers in fixed cars; pass to move on, or RETRY as often as you like).
   Between steps the RADIO talks over your driving (a panel at the top, never stops the game). Progress is saved after every step (localStorage 'racer.story').
   VOICES: every line has an id (c1_prologue_03 ...); a recorded line (racer/assets/vox/<id>.mp3, listed in VOXD by build.py, fetched beside the page) is played with it, radio lines through a radio filter;
   without one the text alone shows, timed by its length. tools/story_lines.js lists every line for recording (racer/story/lines.csv). */
const STORY = {
  flags: {},
  on: false,
  open: false,
  prevCar: null,
  ch: 1,
  step: 0,
  car: 'cc_h_warden',
  cars: {cc_h_warden: 1},
  pos: null,
  key: 'racer.story',
  dlg: null,
  radio: [],
  rcur: null,
  camOn: false,
  shot: 'front',
  shotT: 0,
  actor: null,
  st: {},
  curEv: null,
  title: 0,
  done: false,
  vox: {},
  voxSrc: null
};
const VOXD = {
  /*VOXD*/
}; /* (batch 139) recorded line id: length in seconds (the files are assets/vox/<id>.mp3) */
const STORY_WHO = {
  STATIC: {n: 'DJ STATIC', c: '#ff8a2a', radio: 1},
  MARGO: {n: 'MARGO', c: '#5fd4c4'},
  JULES: {n: 'JULES', c: '#ff5a6a'},
  DEACON: {n: 'DEACON', c: '#ffc23d'},
  YOU: {n: 'YOU', c: '#e8eef2'},
  FENNEC: {n: 'FENNEC BOYS', c: '#9be070'},
  KINGS: {n: 'VALLEY KINGS', c: '#c78bff'},
  RAY: {n: 'RAY', c: '#b06bff'},
  RUNNERS: {n: 'RIDGE RUNNERS', c: '#7fc8ff'},
  CRANE: {n: 'CRANE', c: '#9fd8ff'},
  DISCIPLES: {n: 'DISCIPLES', c: '#ff9d6b'},
  SAINT: {n: 'SAINT', c: '#ff6b3d'},
  HOUSE: {n: 'THE HOUSE', c: '#ffe28a'},
  '': {n: '', c: '#cfe9f5'}
};
/* Chapter 1: THE COAST (Pacifica, Santa Cruz, Gilroy). Lines: [who, text, {s: camera shot, a: action, r: on the radio}] */
const STORY_CH = {
  1: {
    name: 'THE COAST',
    steps: [
      {
        k: 'scene',
        id: 'prologue',
        at: 'gas',
        actor: {car: 'k1', name: 'JULES', place: 'behind'},
        obj: '',
        lines: [
          ['STATIC', "Gooood morning, county. KZRO 88.8, the frequency the cops can't find.", {s: 'wide'}],
          ['STATIC', 'Scanner says a fresh face just rolled up the coast highway in a... hold up. A Warden?'],
          ['STATIC', 'Somebody check on this person.', {s: 'front'}],
          ['MARGO', 'That thing still runs?', {s: 'side'}],
          ['YOU', 'Barely.'],
          ['MARGO', "Then you're in the wrong county. Out here they don't race for pink slips. They race for turf."],
          ['MARGO', 'Five crews. Five regions. You wanna eat, you win.'],
          ['', 'A beat-up Kestrel pulls in hard.', {s: 'actor', a: 'actorGo'}],
          ['JULES', "Margo. Fill it. I'll pay Friday."],
          ['MARGO', 'You said that last Friday.', {s: 'side'}],
          ['JULES', "...Who's the tourist?", {s: 'two'}],
          ['MARGO', 'New driver.'],
          ['JULES', "In THAT? Ha. Coast crew's gonna eat you alive."],
          ['', 'Jules leaves. Without paying.', {s: 'actor', a: 'actorLeave'}],
          ['MARGO', "Don't mind Jules. Three years racing the crews. Never beat one.", {s: 'front'}],
          ['MARGO', 'Start with the Fennec boys down the 1. They drive hatchbacks. Even you can handle hatchbacks.'],
          ['STATIC', "Here's how it works, Nobody. Every win, I play you on the air.", {s: 'wide'}],
          ['STATIC', "Every loss? I play you on the air louder. Let's ride."]
        ]
      },
      {
        k: 'ev',
        id: 'fennec',
        obj: 'Race the Fennec boys to Santa Cruz',
        need: 'win',
        def: {
          type: 'race',
          name: 'Fennec Run',
          diff: 1,
          from: ['cr', 0.42],
          to: ['btp', 0.5],
          prize: 3000,
          lineup: [
            {car: 'cc_n_courier', name: 'TY', sk: 0.78, aggr: 0},
            {car: 'cc_n_courier', name: 'DUKE', sk: 0.76, aggr: 0},
            {car: 'cc_n_courier', name: 'SKIP', sk: 0.74, aggr: 0},
            {car: 'k1', name: 'JULES', who: 'JULES', sk: 0.62}
          ]
        },
        drive: [
          ['STATIC', "The coast belongs to the Surfboard Mafia. Deacon's crew."],
          ['STATIC', 'Their little brothers, the Fennec boys, race the 1 every morning. Start there.'],
          ['STATIC', "Oh, and Jules signed up too. That Kestrel's held together with zip ties. But Jules can drive."]
        ],
        pre: [
          ['FENNEC', 'Yo Static! Put us on! New kid showed up in a MAILBOX!', {s: 'grid', r: 1}],
          ['STATIC', "You heard 'em, county. Fennec boys, Jules, and... the Warden. Lights out in three."]
        ],
        winScene: {
          lines: [
            ['JULES', '...Lucky.', {s: 'front', r: 1}],
            ['MARGO', "Heard you beat the Fennec boys. Don't let it go to your head. They drive hatchbacks.", {r: 1}],
            ['STATIC', 'First W on the board! In a Warden, county. Write that down.', {s: 'high'}]
          ]
        },
        lose: [['STATIC', "Ooh. That one's going on the air all week. Run it back, Nobody."]]
      },
      {
        k: 'open',
        id: 'open',
        lines: [
          ['STATIC', "Okay, Nobody. The county's yours now. Story jobs show up gold on your map."],
          ['STATIC', 'Everything else out there? Races, time trials, cops. Go get paid.'],
          ['MARGO', 'And buy yourself a real car when you can afford one, kid.', {r: 1}]
        ]
      },
      {
        k: 'ev',
        id: 'test',
        obj: "Beat Deacon's time up the coast",
        need: 'medal',
        def: {type: 'trial', name: "Deacon's Test", diff: 1, from: ['cr', 0.95], to: ['cr', 0.3]},
        drive: [
          ['DEACON', 'Yo Static, put me on.', {r: 1}],
          ['STATIC', "Live on the air, it's Deacon! Runs the Surfboard Mafia. Talks like a tide chart."],
          ['DEACON', 'Hey, Warden. You wanna race the Mafia? Cool. Run the 1 back up to Pacifica under my time first. Brah.', {r: 1}]
        ],
        win: [
          ['DEACON', "...Okay. Okay, that's a time. Not bad for a mailbox.", {r: 1}],
          ['STATIC', "Uh oh. Hold on. Scanner's lighting up. Coast cops clocked that run, Nobody."]
        ],
        lose: [['DEACON', 'Bro. My grandma runs it faster. Again.', {r: 1}]]
      },
      {
        k: 'ev',
        id: 'heat',
        obj: 'Lose the cops',
        need: 'escape',
        here: 1,
        def: {type: 'escape', name: 'Heat Check', stars: 2, secs: 180},
        pre: [
          ['STATIC', 'You got heat! Two stars and climbing.', {s: 'high'}],
          ['STATIC', "Lose 'em before Deacon sees you sweat. Break line of sight. They go where they last saw you."]
        ],
        win: [
          ['STATIC', "Clean getaway! The scanner's crying. I love it."],
          ['DEACON', 'Aight, Warden. The 1, down to the southern highway. You and me. Bring the mailbox.', {r: 1}]
        ],
        lose: [['STATIC', "Busted. In a Warden. That's a new low for this county. Try again."]]
      },
      {
        k: 'ev',
        id: 'deacon',
        obj: 'Beat Deacon',
        need: 'win',
        def: {
          type: 'race',
          name: "Deacon's Run",
          diff: 1,
          from: ['cr', 0.5],
          to: ['sh', 0.15],
          prize: 8000,
          lineup: [
            {car: 'cc_n_nitro', name: 'DEACON', who: 'DEACON', sk: 0.7},
            {car: 'cc_coupe', name: 'LOOSE', sk: 0.75},
            {car: 'cc_coupe', name: 'KAHUNA', sk: 0.73}
          ]
        } /* Deacon drives the Surge Sport, the best car of the first tier: you can only win it, never buy it */,
        drive: [
          ['MARGO', "Deacon's been racing the 1 since before you had a license. He'll lean on you in the corners.", {r: 1}],
          ['MARGO', 'Lean back.', {r: 1}]
        ],
        pre: [
          ['DEACON', "You came up the 1 in a Warden? That's not a car, that's a mailbox.", {s: 'grid', r: 1}],
          ['STATIC', 'Main event, county! Deacon versus Nobody. Winner runs the coast!']
        ],
        winScene: {
          actor: {car: 'k1', name: 'JULES', place: 'ahead'},
          lines: [
            ['DEACON', '...Take the Surge. Keys are in it.', {s: 'front', r: 1}],
            ['DEACON', 'And tell Margo she still owes me twenty bucks.', {r: 1}],
            ['DEACON', 'Funny. Jules has been trying to take my car for two years. You did it in a week.', {r: 1}],
            ['', 'Up the road, a beat-up Kestrel sits idling. Then it pulls away.', {s: 'actor', a: 'actorLeave'}],
            ['STATIC', 'THE MAFIA IS SINKING! Nobody takes the coast!', {s: 'high'}],
            ['MARGO', "Not bad, kid. The Valley's next. They don't drive hatchbacks.", {s: 'front', r: 1}]
          ]
        },
        lose: [['DEACON', 'Hang ten, brah. Come back when that mailbox learns to turn.', {r: 1}]]
      },
      {k: 'unlock', car: 'cc_n_nitro', name: 'SURGE SPORT'},
      {k: 'end', next: 'Chapter 2: The Valley', won: 'You run the coast now.'}
    ]
  },
  2: {
    name: 'THE VALLEY',
    steps: [
      {
        k: 'scene',
        id: 'intro',
        lines: [
          ['STATIC', 'KZRO 88.8, still on the air, still illegal. Big news, county: the coast has a new owner.', {s: 'wide'}],
          ['STATIC', "Nobody. In Deacon's Surge. I'm framing the scanner log."],
          ['MARGO', "Valley's next. Strip malls, cul-de-sacs, and the Valley Kings.", {s: 'front', r: 1}],
          ['MARGO', 'Their boss is Ray. Runs a Kestrel RS and a mouth twice its size.', {r: 1}],
          ['STATIC', 'And word is somebody else wants a piece of you. Somebody in a Kestrel held together with zip ties.', {s: 'high'}]
        ]
      },
      {
        k: 'ev',
        id: 'kings',
        obj: 'Beat the Valley Kings across the Valley',
        need: 'win',
        def: {
          type: 'race',
          name: 'Kings of the Cul-de-sac',
          diff: 1,
          from: ['lap', 0.15],
          to: ['bv', 0.85],
          prize: 4000,
          lineup: [
            {car: 'cc_n_magnet', name: 'MOTO', sk: 0.72, aggr: 0},
            {car: 'cc_rally', name: 'BIRDIE', sk: 0.72, aggr: 0},
            {car: 'cc_h_outlaw', name: 'LEFTY', sk: 0.69, aggr: 1}
          ]
        },
        drive: [
          ['STATIC', "The Kings race the Valley loop every night. Three of 'em, one of you."],
          ['STATIC', "Pro tip from a man who's never driven: don't hit the strip mall."]
        ],
        pre: [
          ['KINGS', "Coast kid! Heard you took Deacon's car. Cute. This is the Valley.", {s: 'grid', r: 1}],
          ['STATIC', 'Lights out, county!']
        ],
        win: [
          ['STATIC', 'The Kings just got dethroned! Somebody tell Ray.'],
          ['KINGS', "...Ray's gonna hear about this.", {r: 1}]
        ],
        lose: [['KINGS', 'Go back to the beach, coast kid.', {r: 1}]]
      },
      {
        k: 'ev',
        id: 'mulholland',
        obj: "Run Mulholland under the Kings' best time",
        need: 'medal',
        def: {type: 'trial', name: 'Mulholland Run', diff: 1, from: ['bv', 0.05], to: ['mh', 0.95]},
        drive: [
          ['RAY', 'Yo, Static. This is Ray. Put the coast kid on.', {r: 1}],
          ['RAY', "You wanna race me? Run Mulholland first. Kings' record. Beat it or go home.", {r: 1}]
        ],
        win: [
          ['RAY', '...Huh. Okay. You can drive.', {r: 1}],
          ['STATIC', 'Ray said something nice! Mark the date!']
        ],
        lose: [['RAY', "That's a Sunday drive, kid. Again.", {r: 1}]]
      },
      {
        k: 'ev',
        id: 'jules',
        obj: 'Race Jules, one on one',
        need: 'win',
        def: {
          type: 'race',
          name: 'Northern Race',
          diff: 1,
          from: ['sjp', 0.2],
          to: ['sacp', 0.6],
          prize: 5000,
          lineup: [{car: 'k1', name: 'JULES', who: 'JULES', sk: 0.7, aggr: 1}]
        },
        drive: [
          ['STATIC', "Message coming in. It's... Jules. Reading it on air, because I have no shame."],
          ['JULES', 'Northern Race. San Jose to Sacramento. Just you and me.', {r: 1}],
          ['JULES', 'If I win, you go back to the coast. And stay there.', {r: 1}]
        ],
        pre: [
          ['JULES', "Three years. Three years I've been doing this.", {s: 'front', r: 1}],
          ['JULES', 'You show up and everybody acts like you invented driving.', {r: 1}],
          ['STATIC', 'One on one, county. The tourist and the zip-tie Kestrel. Go!']
        ],
        winScene: {
          lines: [
            ['JULES', '...', {s: 'front', r: 1}],
            ['JULES', "THREE YEARS. You know what that's like? No. You don't.", {r: 1}],
            ['MARGO', 'Leave it, kid. Jules has been losing a long time. It gets heavy.', {r: 1}],
            ['STATIC', "Oof. The tourist beats the local. That's gonna sting for a while.", {s: 'high'}]
          ]
        },
        lose: [
          ['JULES', 'Now you know how it feels.', {r: 1}],
          ['JULES', "...Rematch whenever. Don't make it easy.", {r: 1}]
        ]
      },
      {
        k: 'ev',
        id: 'heat',
        obj: 'Lose the Valley cops',
        need: 'escape',
        here: 1,
        def: {type: 'escape', name: 'Valley Heat', stars: 3, secs: 200},
        pre: [
          ['STATIC', 'Uh oh. Three stars, Nobody. Valley PD does NOT like the Kings losing.', {s: 'high'}],
          ['STATIC', 'Remember: they go where they last saw you. Get out of the circle.']
        ],
        win: [
          ['STATIC', "Gone! The scanner's just crying now."],
          ['RAY', 'Aight. You earned it. The Southern Highway. Tonight. You and me.', {r: 1}]
        ],
        lose: [['STATIC', 'Busted in the Valley. The Kings are gonna put that on a T-shirt.']]
      },
      {
        k: 'ev',
        id: 'ray',
        obj: 'Beat Ray',
        need: 'win',
        def: {
          type: 'race',
          name: "Ray's Run",
          diff: 1,
          from: ['lap', 0.6],
          to: ['sh', 0.3],
          prize: 9000,
          lineup: [
            {car: 'k3', name: 'RAY', who: 'RAY', sk: 0.68},
            {car: 'cc_h_outlaw', name: 'MOTO', sk: 0.69},
            {car: 'cc_h_jammer', name: 'LEFTY', sk: 0.71}
          ]
        },
        drive: [['MARGO', 'Ray brakes late and drives wide. Let him. Take the inside.', {r: 1}]],
        pre: [
          ['RAY', "No offense, coast kid. But Deacon's Surge in the Valley? That's a beach toy.", {s: 'grid', r: 1}],
          ['STATIC', 'Main event! Ray and the Kings versus Nobody. Winner takes the Valley!']
        ],
        winScene: {
          lines: [
            [
              'RAY',
              "...Keys are in the Kestrel. Jules has been begging me for that car for three years. Now it's yours.",
              {s: 'front', r: 1}
            ],
            ['STATIC', 'TWO crews down, county! The coast AND the Valley!', {s: 'high'}],
            ['MARGO', "Mountains next. That's Crane's road. Crane doesn't talk much. Crane doesn't need to.", {s: 'front', r: 1}]
          ]
        },
        lose: [['RAY', "Valley's mine, kid. Come back when you can turn.", {r: 1}]]
      },
      {k: 'unlock', car: 'k3', name: 'KESTREL RS'},
      {k: 'end', next: 'Chapter 3: The Mountains', won: 'The Valley is yours.'}
    ]
  },
  3: {
    name: 'THE MOUNTAINS',
    steps: [
      {
        k: 'scene',
        id: 'intro',
        lines: [
          ['STATIC', "KZRO 88.8, coming to you from a tower I definitely don't own. Mountain report, county.", {s: 'wide'}],
          ['STATIC', "Up north it's the Ridge Runners. Hairpins, cliffs, and their boss: Crane."],
          ['MARGO', "Crane's been racing that pass for thirty years. Never wrecked once.", {s: 'front', r: 1}],
          ['MARGO', "Watch the drops, kid. The mountain doesn't care who you beat down south.", {r: 1}]
        ]
      },
      {
        k: 'ev',
        id: 'pass',
        obj: 'Run the Mountain Pass for a medal',
        need: 'medal',
        def: {type: 'trial', name: 'Mountain Pass', diff: 1, from: ['mp', 0.15], to: ['mp', 0.4]},
        drive: [['STATIC', "Ridge Runners won't race a flatlander. Prove you can climb first."]],
        win: [['STATIC', 'Hold up, the Ridge Runners just called in. They want a race. Ooh.']],
        lose: [['STATIC', "The mountain wins this round. It's undefeated, honestly."]]
      },
      {
        k: 'ev',
        id: 'ridge',
        obj: 'Beat the Ridge Runners up the pass',
        need: 'win',
        def: {
          type: 'race',
          name: 'Ridge Run',
          diff: 1,
          from: ['mp', 0.42],
          to: ['mp', 0.68],
          prize: 6000,
          lineup: [
            {car: 'b1', name: 'PIKE', who: 'RUNNERS', sk: 0.7, aggr: 1},
            {car: 'b1', name: 'HOLLIS', sk: 0.69, aggr: 1},
            {car: 'cc_h_scorch', name: 'JUNE', sk: 0.72, aggr: 0}
          ]
        },
        pre: [
          ['RUNNERS', 'Flatlander. You know these roads have edges, right?', {s: 'grid', r: 1}],
          ['STATIC', 'Up the pass, county! Go!']
        ],
        win: [
          ['STATIC', 'Flatlander beats the Runners on their own road!'],
          ['STATIC', "Wait. Somebody else just entered Crane's mountain event. Uninvited. In a Kestrel."]
        ],
        lose: [['RUNNERS', 'Stick to the valley, flatlander.', {r: 1}]]
      },
      {
        k: 'ev',
        id: 'jules',
        obj: 'Survive the mountain death race',
        need: 'medal',
        def: {
          type: 'death',
          name: 'Ridge Wreckers',
          diff: 1,
          from: ['mp', 0.72],
          to: ['mp', 0.97],
          prize: 7000,
          goals: [1500, 3000, 4500],
          lineup: [
            {car: 'k1', name: 'JULES', who: 'JULES', sk: 0.72, aggr: 2},
            {car: 'b1', name: 'PIKE', sk: 0.72, aggr: 2},
            {car: 'cc_h_scorch', name: 'HOLLIS', sk: 0.71, aggr: 2}
          ]
        },
        drive: [['MARGO', "That's Jules behind you. That kid's not racing. That kid's angry. Be careful.", {r: 1}]],
        pre: [
          ['JULES', "Everybody loves the tourist. Let's see how the tourist likes the guardrail.", {s: 'rear', r: 1}],
          ['STATIC', 'This is NOT a race anymore, county. Wreck or be wrecked!']
        ],
        winScene: {
          lines: [
            ['CRANE', "That one drives like they've got something to prove to a ghost.", {s: 'front', r: 1}],
            ['CRANE', "You don't. Remember that.", {r: 1}],
            ['STATIC', "Crane spoke! Crane SPOKE! Thirty years, county. That's the third sentence ever."]
          ]
        },
        lose: [['STATIC', 'Wrecked on the mountain. Jules is laughing on every channel. Run it back.']]
      },
      {
        k: 'ev',
        id: 'heat',
        obj: 'Lose the Highway Patrol',
        need: 'escape',
        here: 1,
        def: {type: 'escape', name: 'Mountain Heat', stars: 3, secs: 200},
        pre: [['STATIC', 'All that wreckage brought the Highway Patrol up the hill. Three stars!', {s: 'high'}]],
        win: [['STATIC', "Lost 'em in the pines! Crane wants to see you. Northern Highway."]],
        lose: [['STATIC', 'Busted on a mountain. At least the view was nice.']]
      },
      {
        k: 'ev',
        id: 'crane',
        obj: 'Beat Crane',
        need: 'win',
        def: {
          type: 'race',
          name: "Crane's Line",
          diff: 1,
          from: ['nt1', 0.1],
          to: ['nt2', 0.9],
          prize: 11000,
          lineup: [
            {car: 'cc_h_widow', name: 'CRANE', who: 'CRANE', sk: 0.68},
            {car: 'b1', name: 'PIKE', sk: 0.62},
            {car: 'cc_h_scorch', name: 'JUNE', sk: 0.63}
          ]
        },
        drive: [['MARGO', 'Crane drives a Nightshade. Smooth. Thirty years without a single mistake.', {r: 1}]],
        pre: [
          ['CRANE', '...', {s: 'grid', r: 1}],
          ['STATIC', "That's all you get from Crane, county. Lights out!"]
        ],
        winScene: {
          lines: [
            ['CRANE', 'Thirty years.', {s: 'front', r: 1}],
            ['CRANE', "Take the Nightshade. It never let me down. It won't let you down.", {r: 1}],
            ['STATIC', 'THREE crews, county! The coast, the Valley, the mountains! Nobody is SOMEBODY now.', {s: 'high'}],
            ['MARGO', "The desert's next. Saint's crew. They don't race clean, kid.", {s: 'front', r: 1}]
          ]
        },
        lose: [['CRANE', '...Again.', {r: 1}]]
      },
      {k: 'unlock', car: 'cc_h_widow', name: 'NIGHTSHADE SUPER'},
      {k: 'end', next: 'Chapter 4: The Desert', won: 'The mountains are yours.'}
    ]
  },
  4: {
    name: 'THE DESERT',
    steps: [
      {
        k: 'scene',
        id: 'intro',
        lines: [
          ['STATIC', "KZRO 88.8! It's a hundred and nine degrees and the signal's cooking. Desert report.", {s: 'wide'}],
          ['STATIC', "Out here it's Saint and the Disciples. They don't race for turf. They race for blood."],
          ['MARGO', 'Saint runs everything from Palm Springs to Barstow. Every race is rigged.', {s: 'front', r: 1}],
          ['MARGO', 'Win anyway.', {r: 1}]
        ]
      },
      {
        k: 'ev',
        id: 'dunes',
        obj: 'Win the Palm Springs race',
        need: 'win',
        def: {
          type: 'race',
          name: 'Dune Line',
          diff: 1,
          from: ['psp', 0.2],
          to: ['sh', 0.08], /* (batch 120) out along the desert highway (it was 'el' 0.8: 0.7 mi from the start) */
          prize: 7000,
          lineup: [
            {car: 'j1', name: 'ABEL', who: 'DISCIPLES', sk: 0.68, aggr: 1},
            {car: 'u2', name: 'MARA', sk: 0.7, aggr: 1},
            {car: 't1', name: 'SILAS', sk: 0.67, aggr: 1}
          ]
        },
        pre: [
          ['DISCIPLES', "Saint says welcome to the desert. Saint says you won't leave it.", {s: 'grid', r: 1}],
          ['STATIC', 'Go!']
        ],
        win: [['STATIC', 'Disciples down! Saint is NOT gonna like that.']],
        lose: [['DISCIPLES', 'The desert keeps what it takes.', {r: 1}]]
      },
      {
        k: 'ev',
        id: 'canyon',
        obj: 'Run the Canyon for a medal',
        need: 'medal',
        def: {type: 'trial', name: 'Canyon Run', diff: 1, from: ['cyr', 0.1], to: ['cyr', 0.6]},
        drive: [['STATIC', "The canyon road. Long drops, no rails. Saint's favorite place to lose people."]],
        win: [['STATIC', 'Clean run! Okay, Saint just called a death race. And guess who signed up. Jules.']],
        lose: [['STATIC', 'The canyon says no. Try again before Saint hears.']]
      },
      {
        k: 'ev',
        id: 'ambush',
        obj: "Survive Saint's death race",
        need: 'medal',
        def: {
          type: 'death',
          name: "Saint's Ambush",
          diff: 1,
          from: ['eh', 0.2],
          to: ['barp', 0.5],
          prize: 9000,
          goals: [1500, 3000, 4500],
          lineup: [
            {car: 'j1', name: 'ABEL', sk: 0.69, aggr: 2},
            {car: 'u2', name: 'MARA', sk: 0.7, aggr: 2},
            {car: 't1', name: 'SILAS', sk: 0.68, aggr: 2},
            {car: 'k1', name: 'JULES', who: 'JULES', sk: 0.7, aggr: 0}
          ]
        },
        drive: [['MARGO', "Saint's crew is going after Jules, not just you. Watch your back. Watch Jules's too.", {r: 1}]],
        pre: [
          ['JULES', "Don't look at me like that. I need the money.", {s: 'front', r: 1}],
          ['STATIC', 'Death race in the desert, county. Good luck. Seriously.']
        ],
        win: [['STATIC', "You made it through! But... hold on. Jules didn't."]],
        lose: [['STATIC', 'The Disciples got you. Shake it off and run it back.']]
      },
      {
        k: 'scene',
        id: 'wreck',
        lines: [
          ['STATIC', "Saint's boys ran Jules off the highway outside Barstow. The Kestrel's on its roof.", {s: 'high'}],
          ['STATIC', "Saint's crew is still out there. If you go after them now, you catch them."],
          ['', 'Smoke on the shoulder. A beat-up Kestrel, upside down. Nobody else is stopping.', {s: 'wide'}]
        ]
      },
      {
        k: 'choice',
        id: 'helped',
        title: 'JULES IS DOWN',
        sub: "The Kestrel is on its roof. Saint's crew is getting away.",
        opts: [
          {label: 'STOP AND HELP', v: 1},
          {label: 'KEEP DRIVING', v: 0}
        ]
      },
      {
        k: 'scene',
        id: 'help',
        if: 'helped',
        lines: [
          ['JULES', "...Why'd you stop?", {s: 'front'}],
          ['YOU', 'Nobody else was going to.'],
          ['JULES', '...', {s: 'side'}],
          ['JULES', "Saint's crew cheats. Past Indio there's a dirt trail through the canyon. They cut the corner every race."],
          ['JULES', "Use it. And... thanks. Don't tell anybody I said that."],
          ['STATIC', 'Did I just hear that? On my frequency? Jules said THANKS?', {s: 'high'}]
        ]
      },
      {
        k: 'radio',
        id: 'nohelp',
        ifNot: 'helped',
        lines: [
          ['MARGO', "Jules is out. Whole car's gone. Can't say I'm surprised.", {r: 1}],
          ['STATIC', "Cold, Nobody. Cold. But Saint's still out there."]
        ]
      },
      {
        k: 'ev',
        id: 'saint',
        obj: 'Beat Saint',
        need: 'win',
        def: {
          type: 'race',
          name: "Saint's Road",
          diff: 1,
          from: ['sh3', 0.3] /* (batch 121) down the highway from the north (from Mojave Works it was boxed in: 1.5 mi) */,
          to: ['psp', 0.5],
          prize: 13000,
          lineup: [
            {car: 's2', name: 'SAINT', who: 'SAINT', sk: 0.71},
            {car: 'j1', name: 'ABEL', sk: 0.67},
            {car: 'u2', name: 'MARA', sk: 0.69}
          ]
        },
        drive: [['SAINT', "So you're the one they call Nobody. I'll make sure that's what you go back to being.", {r: 1}]],
        pre: [
          ['SAINT', 'Every road out here is mine, Nobody. Every single one.', {s: 'grid', r: 1}],
          ['STATIC', 'Main event! Saint versus Nobody! Winner takes the desert!']
        ],
        winScene: {
          lines: [
            ['SAINT', "...Take the Stag. It's cursed anyway.", {s: 'front', r: 1}],
            ['STATIC', 'FOUR CREWS, county! The coast, the Valley, the mountains, the desert!', {s: 'high'}],
            ['MARGO', 'That leaves one, kid. Vegas. The House.', {s: 'front', r: 1}],
            ['MARGO', "Nobody's ever beaten the House. Fitting, huh?", {r: 1}]
          ]
        },
        lose: [['SAINT', "The desert keeps what it takes. Come back when you've got nothing left to lose.", {r: 1}]]
      },
      {k: 'unlock', car: 's2', name: 'STAG ZERO'},
      {k: 'end', next: 'Chapter 5: Las Vegas', won: 'The desert is yours.'}
    ]
  },
  5: {
    name: 'LAS VEGAS',
    steps: [
      {
        k: 'scene',
        id: 'intro',
        lines: [
          ['STATIC', 'KZRO 88.8. Final chapter, county. I can feel it in my antenna.', {s: 'wide'}],
          ['STATIC', 'Four crews down. One left. The House runs Las Vegas, and the House never loses.'],
          ['DEACON', "Yo, Warden. It's Deacon. Heard you're going to Vegas.", {s: 'front', r: 1}],
          ['DEACON', "Nobody's ever beaten the House, brah. So, like... be the first. Cool? Cool.", {r: 1}],
          ['MARGO', "Even Deacon's rooting for you now. Don't let it go to your head.", {r: 1}]
        ]
      },
      {
        k: 'ev',
        id: 'road',
        obj: 'Race the House runners to Las Vegas',
        need: 'win',
        def: {
          type: 'race',
          name: 'Road to Vegas',
          diff: 1,
          from: ['eh', 0.8],
          to: ['vegp', 0.5],
          prize: 9000,
          lineup: [
            {car: 'c1', name: 'ACE', who: 'HOUSE', sk: 0.68, aggr: 1},
            {car: 'm1', name: 'KING', sk: 0.68, aggr: 1},
            {car: 'cc_h_reaper', name: 'QUEEN', sk: 0.67, aggr: 1}
          ]
        },
        pre: [
          ['HOUSE', 'The House sends its regards. And its runners.', {s: 'grid', r: 1}],
          ['STATIC', 'Mojave to Vegas, county! Go!']
        ],
        win: [['STATIC', "You made it to Vegas! The House's runners are walking home!"]],
        lose: [['STATIC', 'The House wins this hand. Deal again.']]
      },
      {
        k: 'ev',
        id: 'strip',
        obj: 'Run the Vegas loop for a medal',
        need: 'medal',
        def: {
          type: 'trial',
          name: 'The Strip',
          diff: 1,
          from: ['mojp', 0.45],
          to: ['vegp', 0.3]
        } /* its start sat on a map race's start (the race's card came up instead) */,
        drive: [['STATIC', "The House wants to see what you've got before it sits down. Run the loop."]],
        win: [['STATIC', "The House saw that. And now the House's cops saw that too. Uh oh."]],
        lose: [['STATIC', 'Not fast enough for Vegas. Again.']]
      },
      {
        k: 'ev',
        id: 'heat',
        obj: "Lose the House's cops",
        need: 'escape',
        here: 1,
        def: {type: 'escape', name: 'House Rules', stars: 4, secs: 220},
        pre: [['STATIC', 'FOUR STARS, Nobody! The House owns the cops out here! Helicopter and everything!', {s: 'high'}]],
        win: [['STATIC', 'You lost them! In VEGAS! The House just put its cards down. It wants to race.']],
        lose: [['STATIC', 'Busted in Vegas. The House always wins. Prove it wrong.']]
      },
      {
        k: 'ev',
        id: 'house',
        if: 'helped',
        obj: 'Beat the House',
        need: 'win',
        def: {
          type: 'race',
          name: 'The House',
          diff: 1,
          from: ['vegp', 0.7],
          to: ['psp', 0.5],
          prize: 25000,
          lineup: [
            {car: 'h2', name: 'THE HOUSE', who: 'HOUSE', sk: 0.55},
            {car: 'c1', name: 'ACE', sk: 0.66},
            {car: 'cc_h_reaper', name: 'QUEEN', sk: 0.65},
            {car: 'm1', name: 'JULES', who: 'JULES', sk: 0.76, aggr: 0, ally: 1}
          ]
        },
        drive: [
          ['JULES', "Hey. Borrowed a car. I'm in the race. I'll keep the House's runners off you.", {r: 1}],
          ['JULES', "Go. I got your back. Don't make me regret it.", {r: 1}]
        ],
        pre: [
          ['HOUSE', 'Everyone who came here to beat me came in something fast. What did you bring?', {s: 'grid', r: 1}],
          ['YOU', 'A friend.'],
          ['STATIC', 'THE FINAL RACE, county! Nobody and Jules against the House! LIGHTS OUT!']
        ],
        winScene: {
          lines: [
            ['HOUSE', '...', {s: 'front', r: 1}],
            ['HOUSE', 'Take the Veyra. Fastest thing in the county. The House is closed.', {r: 1}],
            ['JULES', 'WE DID IT! I mean. YOU did it. But I helped.', {r: 1}],
            ['STATIC', 'NOBODY BEAT THE HOUSE! FIVE CREWS, COUNTY! FIVE!', {s: 'high'}]
          ]
        },
        lose: [['HOUSE', 'The House always wins. Sit down. Deal again.', {r: 1}]]
      },
      {
        k: 'ev',
        id: 'house2',
        ifNot: 'helped',
        obj: 'Beat the House',
        need: 'win',
        def: {
          type: 'race',
          name: 'The House',
          diff: 1,
          from: ['vegp', 0.7],
          to: ['psp', 0.5],
          prize: 25000,
          lineup: [
            {car: 'h2', name: 'THE HOUSE', who: 'HOUSE', sk: 0.56},
            {car: 'c1', name: 'ACE', sk: 0.68},
            {car: 'cc_h_reaper', name: 'QUEEN', sk: 0.67},
            {car: 'm1', name: 'KING', sk: 0.67}
          ]
        },
        pre: [
          ['HOUSE', 'Everyone who came here to beat me came in something fast. What did you bring?', {s: 'grid', r: 1}],
          ['STATIC', 'THE FINAL RACE, county! Nobody against the House! LIGHTS OUT!']
        ],
        winScene: {
          lines: [
            ['HOUSE', '...', {s: 'front', r: 1}],
            ['HOUSE', 'Take the Veyra. Fastest thing in the county. The House is closed.', {r: 1}],
            ['STATIC', 'NOBODY BEAT THE HOUSE! FIVE CREWS, COUNTY! FIVE!', {s: 'high'}]
          ]
        },
        lose: [['HOUSE', 'The House always wins. Sit down. Deal again.', {r: 1}]]
      },
      {k: 'unlock', car: 'h2', name: 'VEYRA'},
      {
        k: 'scene',
        id: 'epilogue',
        at: 'gas',
        if: 'helped',
        actor: {car: 'k1', name: 'JULES', place: 'behind'},
        lines: [
          ['STATIC', "Gooood morning, county. KZRO 88.8. Quiet morning. Nobody's racing. Nobody needs to.", {s: 'wide'}],
          ['MARGO', 'Five crews. Took you less than a summer.', {s: 'side'}],
          ['', 'A beat-up Kestrel pulls in. Slowly, this time.', {s: 'actor', a: 'actorGo'}],
          ['JULES', 'Margo. Fill it. Paying cash.', {s: 'two'}],
          ['MARGO', '...Who are you and what did you do with Jules?'],
          ['JULES', "Next summer I'm racing you for real. No crews. No Vegas. Just us."],
          ['YOU', "You'll lose."],
          ['JULES', '...Probably.', {s: 'front'}],
          ['STATIC', "That's the story, county. Nobody came up the coast in a mailbox and took everything. Stay tuned.", {s: 'high'}]
        ]
      },
      {
        k: 'scene',
        id: 'epilogue2',
        at: 'gas',
        ifNot: 'helped',
        lines: [
          ['STATIC', "Gooood morning, county. KZRO 88.8. Quiet morning. Nobody's racing. Nobody needs to.", {s: 'wide'}],
          ['MARGO', 'Five crews. Took you less than a summer.', {s: 'side'}],
          ['MARGO', 'Heard Jules left the county. Sold what was left of the Kestrel for parts.'],
          ['MARGO', 'You won everything, kid. Hope it was worth it.', {s: 'front'}],
          ['STATIC', "That's the story, county. Nobody came up the coast in a mailbox and took everything. Stay tuned.", {s: 'high'}]
        ]
      },
      {k: 'end', next: '', won: 'You run the whole county.'}
    ]
  }
};
/* line ids for voices: c<chapter>_<step id>_<part>_<nn> */
for (const ch in STORY_CH)
  for (const s of STORY_CH[ch].steps) {
    const tag = (k, L) => {
      if (L)
        L.forEach((l, i) => {
          l[2] = l[2] || {};
          l[2].id = 'c' + ch + '_' + (s.id || s.k) + '_' + k + '_' + String(i + 1).padStart(2, '0');
        });
    };
    tag('l', s.lines);
    tag('drive', s.drive);
    tag('pre', s.pre);
    tag('win', s.win);
    tag('lose', s.lose);
    if (s.winScene) tag('ws', s.winScene.lines);
  }
