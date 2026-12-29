// The road through the story, one mission handing over to the next. The thread is a passcode: Scroll sits behind a lock screen with six digits,
// every mission wins one of them (or something he needs for the next one), and whoever helps him knows who has the next. story.js runs it.
// All words of the missions are here. One page of the talk box holds about 95 letters.
export const WHO = {
  pim: { name: 'Granny Pim', kind: 'granny', r: .37, wear: .55 }, swipe: { name: 'Swipe', kind: 'dead', r: .21 }, net: { name: 'Barnaby Net', kind: 'farmer', r: .62 }, dune: { name: 'Madam Bargain', kind: 'woman', r: .83 },
  buffer: { name: 'Buffer', kind: 'gaunt', r: .44 }, tock: { name: 'Mister Tock', kind: 'elder', r: .29 }, nova: { name: 'Nova, nine and a half', kind: 'girl', r: .52 }, gate: { name: 'Captcha', kind: 'husk', r: .71 },
};
// step: at: which camp stands there, who waits there, title: what he has to do, why: the line under it while he is on the way
export const STEPS = {
  1: { at: 'hill', who: 'pim', title: 'Ride down to the fire', why: 'Somebody down there is waving' },
  2: { at: 'hill', who: 'pim', title: 'Land 3 big jumps' },
  3: { at: 'hill', who: 'pim', title: 'Find Granny Pim', why: 'She has sewn something' },
  4: { at: 'hill', who: 'pim', title: 'Fly for 5 seconds' },
  5: { at: 'race', who: 'swipe', title: 'Beat Swipe in a race', why: 'He has the 2nd digit', mark: 'Swipe and his gang' },
  6: { at: 'shore', who: 'net', title: 'Find the fisherman by the sea', why: 'He pulled up the 3rd digit', mark: 'The fisherman' },
  7: { at: 'shore', who: 'net', title: 'Catch the runaway ideas', why: 'Then he remembers the 3rd digit' },
  8: { at: 'dune', who: 'dune', title: 'Find the trader in the desert', why: 'The 4th digit went with her goods', mark: 'The trader' },
  9: { at: 'dune', who: 'dune', title: 'Bump the thief Popup 3 times', why: 'He has her crate' },
  10: { at: 'race', who: 'buffer', title: 'Win the desert rally', why: 'First prize: the 4th digit', mark: 'The desert rally' },
  11: { at: 'clock', who: 'tock', title: 'Find the clock keeper', why: 'He counts everything. Also to 5', mark: 'The clock keeper' },
  12: { at: 'clock', who: 'tock', title: 'Bring back the stolen hours', why: 'They hang in the air behind the ramps' },
  13: { at: 'star', who: 'nova', title: 'Find the girl with the telescope', why: 'She saw where the 6th digit fell', mark: 'The stargazer' },
  14: { at: 'star', who: 'nova', title: 'Ride through a portal', why: 'The 6th digit fell into the green world', mark: 'Portal' },
  15: { title: 'Free a village', why: 'Its people hide the 6th digit' },
  16: { at: 'race', who: 'gate', title: 'Challenge King Scroll', why: 'You have the whole code', mark: 'The lock screen' },
  17: { title: 'Good morning', why: 'Everything is yours now. Ride as you like' },
};
export const SAY = {
  // Granny Pim
  ask: ['Stop! Yes, you, with the red curtain on your back. Are you the one from upstairs?', 'Then you are late. The P.H.O.N.E. came through here on Tuesday. Since then nobody jumps any more. They all stand around and look at their hands.', 'I could sew you something for flying. But first I want to see that your knees still work.', 'Three big jumps. And land them, please. I have only just mowed the hill.'],
  knee: ['The thing in the middle of your leg, dear. It bends.', 'Three big jumps. Off you go.'], go: ['Good. The ramps are the big things that point at the sky. You cannot miss them. Well, you can, but it hurts.'],
  later: ['Take your time, dear. I am made of dream. I do not get older.'],
  sew: ['There you are. What took you so long?', 'How I got here first? This is a dream, dear. I took the stairs.', 'I saw your jumps. Very nice. The last one made me drop a stitch.', 'Now hold still. These were your pyjamas. You left them up there, so I took them in a little.'],
  flown: ['He flies! I will tell the whole knitting circle.', 'Now listen, dear. King Scroll hides behind a lock screen. Six digits. I overheard the first one: it is a 1.', 'The second is with Swipe, one of his goons. He only gives it to somebody faster than him. Show him your back wheel.'],
  // Swipe
  swipe: ['Whoa! A guy without a phone in his hand. Gang, look! He is looking UP!', 'You want a digit of the code? I am Swipe. I move left. I move right. That is my whole personality.', 'Down the hill, from ring to ring. Six riders. Be in the top 3 and the digit is yours.'], swipeNo: ['Swiping you away, then. Come back when you have wheels.'],
  swipeLost: [['Aaand you are gone. Like a photo I did not like. Again?'], ['Even Lag was in front of you. LAG! Again?'], ['You brake for flowers, I saw it. Again?'], ['My phone was on two percent and I still won. Again?']],
  swipeWon: ['Nobody has ever swiped ME away before. It feels weird. Is this a feeling?', 'The second digit is a 2. And take my tank, I am walking home. Longer boost for you.', 'The third one? We threw it into the sea. An old fisherman pulled something out. Follow the smell.'],
  // the fisherman
  net: ['Psst! Not so loud, you scare the ideas away. Yes, ideas. They live in the water. Here you catch your best ones.', 'I had the digit in my net this morning. Number 3 of 6. I even had an idea how to remember it.', 'Then a notification went PING, I jumped, and all eight ideas escaped. They are flying about over the sea.', 'Can that bike swim? No? Mine could not either until it had to. Catch them for me!'], netNo: ['Then I will sit here and think of nothing. It is going very well.'],
  netWait: n => [`Still ${n} out there. The bright ones over the water. Do not think about them too hard, they pop.`],
  netDone: ['All eight! Ah, there it is again. It was... a 3. The third digit is a 3. I wrote a song about it. It is short.', 'Take my speedboat. I only ever used it to sit in.', 'The fourth digit was in a crate. A trader from the desert bought it. Madam Bargain. Do not buy a carpet.'],
  // the trader
  dune: ['Welcome, welcome! Sand? Best sand of the desert, today only half the price.', 'A crate with a digit in it? I HAD one! With my buggy key on top. Then this Popup jumps in front of me. "Are you sure?" he says. "Yes," I say. And the crate is gone!', 'He is still hopping around down there. Bump him three times and he drops everything.', 'And do not click on him!'], duneNo: ['No hurry. I will just stand here and get poorer.'],
  duneLost: [['He closed himself and came back twice as big. Typical. Try again?'], ['He got away. He has one weak point: his back. Try again?']],
  duneWon: ['My crate! My key! You know what, keep the buggy. The seat is full of sand anyway.', 'The digit? Hmm. The crate is empty. Only a flyer: "Desert rally. First prize: digit number 4."', 'The race is run by a tall fellow called Buffer. He is very fast, once he has loaded.'],
  // Buffer
  buffer: ['Hel...', '...', '...lo. Sorry. I am Buffer. I am hosting the ra...', '...lly. Eight riders. Be in the top 2 and you get the fourth digit. Ready in 3... 2... no wait.'], bufferNo: ['I will wait. Waiting is my gr... eat strength.'],
  bufferLost: [['You were at 99 percent. That is the worst place to stop. Again?'], ['Clickbait won. You will not believe how. Again?'], ['Please try again later. Or now. Now is good. Again?']],
  bufferWon: ['How are you so... fast? You did not even show an advert first.', 'The fourth digit is a 4. Do you see a pattern? No? Me neither. And here is the big tank. Boost until you see stars.', 'Digit five is known to the clock keeper. We stole his hours. He never gets round to being angry about it.'],
  // the clock keeper
  tock: ['You are late. Everybody is late. It has been five minutes to nine since spring.', 'Do you know how many hours people give the P.H.O.N.E.? Seven a day! It took them right out of my clock.', 'They hang in the air over the hill, high behind the ramps. Jump or fly through them and they come home.', 'Bring me all seven and I tell you the fifth digit. I have plenty of time. That was a joke. I have none.'], tockNo: ['Later, later. That is what the seven hours said too.'],
  tockWait: n => [`${n} hours are still missing. That is half a film. Or one very good afternoon.`],
  tockDone: ['Seven hours! They are all back. Do you hear it? Tick. Tock. That is my name, by the way.', 'The fifth digit is a 5. And because you brought me time, you may now turn it: day, night, weather, as you please.', 'The last digit? A child was asking for you. With a telescope. She is much too clever. Be careful.'],
  // the girl
  nova: ['You are shorter than in the telescope.', 'I am Nova. I am nine and a half and I know everything about the sky. Ask me something. No, not now.', 'I saw Scroll throw the sixth digit into a portal. It flew through space, once round a black hole, and landed in the green world.', 'I pointed my telescope at a portal and told it to stay open. Ride through. Do not lick anything.'], novaNo: ['Fine. I will send my rabbit. He has more courage and better ears.'],
  novaWait: ['The portal is the big round thing full of stars. If you can count to one, you can find it.'],
  // the green world
  green: ['This is where the first people went who switched it off. All this green is boredom. Good boredom.', 'The bit rot has eaten their villages. Free one of them. Somebody there must have seen the digit.'],
  freed: ['You did it! We were pixels for so long, I still think in squares.', 'The sixth digit? The children drew it on the well. It is a 6.', 'One, two, three, four, five, six. THAT is his passcode? My goat has a better one.', 'He sits on the old hill, behind his lock screen. Go. Wake everybody up.'],
  // the last one
  gate: ['HALT. Before you see the king you must prove that you are not a robot.', 'Click on everything that is a bicycle.'], gateYes: ['That was... correct. Nobody ever gets that right.', 'Then type the code. I am not looking. I am looking a little.'], gateNo: ['A traffic light is not a bicycle. Although I have my doubts too.'],
  king: ['1 2 3 4 5 6?! WHO TOLD YOU? THAT WAS MY BIRTHDAY!', 'FINE. ONE RACE. DOWN MY HILL. IF I WIN, YOU SCROLL FOREVER.'],
  kingLost: [['ONE MORE. JUST ONE MORE. THAT IS WHAT THEY ALL SAY. AGAIN?'], ['YOU LOOKED AT MY THUMB, DID YOU NOT? AGAIN?'], ['I HAVE NO END, LITTLE MAN. I AM BOTTOMLESS. AGAIN?']],
  won: ['Everybody in here is looking up again. You did that. In your sleep.', 'The phone? It lies face down on your night table. Let it. The hill has no end, and now it is all yours.'],
};
export const CHAT = {
  pim: [['Fly, dear, fly! I did not sew that for walking.'], ['He looked bigger in the brochure, the hero. But the curtain suits you.'], ['If you see the P.H.O.N.E., tell it I want my Tuesday back.'], ['I knitted a scarf for the hill once. It was too long. Now it is the road.'], ['Eat something, dear. In dreams it does not count.']],
  any: [['Good luck out there.'], ['You again! I had just forgotten you.'], ['The next digit will not find itself. I tried that.'], ['Mind the ramps. Or do not. That is what they are for.']],
};
