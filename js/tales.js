// What people say. {n} the listener's errand partner, {p} a place, {i} the thing carried, {h} the speaker's own place.
// Lines are short: the box holds four rows of pixel letters.
export const MEN = ['Aldo', 'Bram', 'Corin', 'Dario', 'Edwin', 'Falk', 'Gus', 'Hale', 'Ivo', 'Joss', 'Kit', 'Leif', 'Milo', 'Nils', 'Otto', 'Pim', 'Rolf', 'Sven', 'Tobin', 'Wim', 'Anselm', 'Jory', 'Osk', 'Perrin'];
export const WOMEN = ['Ada', 'Bea', 'Cleo', 'Dora', 'Edda', 'Fern', 'Greta', 'Hana', 'Ilse', 'June', 'Kaya', 'Lotte', 'Mira', 'Nell', 'Olga', 'Petra', 'Rosa', 'Suri', 'Tess', 'Wilma', 'Yara', 'Zinnia', 'Maud', 'Linnea'];
export const KINGS = ['Aldric', 'Baldur', 'Conrad', 'Edric', 'Godwin', 'Harald', 'Leopold', 'Osric', 'Roderick', 'Theobald', 'Magnus', 'Alaric'], QUEENS = ['Adela', 'Beatrix', 'Isolde', 'Matilda', 'Rosamund', 'Theodora', 'Gisela', 'Rowena', 'Sunniva', 'Elspeth'];
export const ITEM = { bread: 'warm bread', letter: 'a sealed letter', potion: 'a green potion', flower: 'a star flower', book: 'an old book', hammer: 'a good hammer', crown: 'the lost crown', jar: 'a jar of colour' };
export const GOODS = { baker: ['bread'], smith: ['hammer'], farmer: ['flower', 'bread'], woman: ['flower', 'letter'], granny: ['potion', 'book'], man: ['letter', 'hammer'], priest: ['book', 'potion'], king: ['letter'], queen: ['book', 'letter'], guard: ['letter'], elder: ['book', 'potion'], girl: ['flower'], child: ['letter'] };

// small talk, by trade
export const CHAT = {
  king: [['I have a throne, a crown and nine kinds of cheese.', 'What I do not have is anybody who can ride like you.'], ['They told me a rider came through my gate at four hundred.', 'Do it again. I was looking the other way.'], ['A king should walk among his people.', 'Mostly I walk to the baker.']],
  queen: [['He says he rules the castle.', 'Ask him where the keys are.'], ['I watched you come down the hill. You never touched the brakes once.', 'I approve.'], ['The view from the tower is the best in the land.', 'The stairs are the worst.']],
  guard: [['Nobody gets past me.', 'Except you. Twice. At speed.'], ['I used to jump off ramps too.', 'Then I took a spear to the fuel tank.'], ['Quiet night. Quiet morning.', 'Then you.'], ['Helmet stays on? Good.', 'Mine too. Nobody here knows what my hair looks like.']],
  elder: [['When I was young the hill was just as long.', 'But we had to walk it.'], ['Every road here was drawn by somebody who was lost.', 'That is why they are so pretty.'], ['Swing light when they are many. Swing hard when they are big.', 'And do not stand still. That is all I know about fighting.']],
  priest: [['I ring the bell at sunrise.', 'On cloudy days I guess.'], ['There is a tower that goes up into the sky.', 'I have seen its road. I have not seen anyone finish it on foot.'], ['Colour is only light that decided to stay.']],
  baker: [['Smell that? Rye, honey, a little sea salt.', 'And I dropped one. Do not look down.'], ['A rider once caught a loaf from me at full speed.', 'We never saw the loaf again. Or the arm of my stall.'], ['Flour is just very patient bread.']],
  smith: [['That is no village blade on your back.', 'Keep it moving and it will never need me.'], ['Hot iron, cold water, loud noise.', 'It is a good life.'], ['A heavy swing after two light ones lifts them right off their feet.', 'I have seen it. I have also ducked.']],
  farmer: [['The grass grows while you look at it. Go on, look.'], ['You flattened a whole row of my flowers.', 'They stood up again. Tough little things.'], ['I plant in spring, I pick in autumn.', 'In between I watch you fly over.']],
  woman: [['My cousin threw a net into that sea.', 'A hand threw it back.'], ['We hang the washing out and by noon it smells of clouds.'], ['If you see a red cape in a tree, that is not ours.', 'Oh. It is yours.']],
  granny: [['Eat something, dear. You are thin as a lance.'], ['In my day the dead stayed dead.', 'They had manners.'], ['I knitted a cape once.', 'It did not flutter half as well as that one.']],
  girl: [['Is it true that you fell from space?', 'Did it hurt?'], ['I am going to have a bike too.', 'Mine will have wings AND a horn.'], ['I counted all the flowers.', 'There are a lot.']],
  child: [['Whoa. WHOA. Is that a real sword?', 'Can I hold it? No? Just the handle?'], ['I saw a ship in the sky!', 'Papa says it was an airliner. Papa is no fun.'], ['Vroom.', 'Vroom vroom.', 'That is all I wanted to say.']],
  man: [['Big sky today.', 'Same as yesterday. I like it.'], ['They say there is a hand in the sea as big as a hill.', 'I say: do not shake it.'], ['Head down, wings in, and you fall like a stone.', 'I tried it off the barn. The hay was a good idea.']],
};
export const AFTER = [['You cut the rot out of {h}.', 'There is a loaf on every table with your name on it.'], ['I slept under the floor for a month.', 'Last night I slept under the stars. Thank you.'], ['The birds came back the same day you did.']];
export const STATUE = ['...', 'Cold as stone. The eyes seem to follow the light.'];

// ---- errands ----
export const TALE = {
  free: {
    ask: [['You there, with the blade! {p} has fallen.', 'The dead walk its streets, slow and hungry, and black rot grows between the houses.', 'Cut the rot out by the root and they crumble. Will you go?'], ['We hear moaning when the wind turns. It comes from {p}.', 'Good people lived there. Tear out the rot and they will find their way home.'], ['My sister lives in {p}. Lived. I do not know.', 'There is something growing in the ground there, and it raises them. Please end it.']],
    yes: 'I will free it', no: 'Not today', go: ['Keep moving, and never let them close in behind you. The bow reaches far.', 'Sword for the crowd, bow for the far ones. Come back in one piece.'], wait: ['{p} still groans at night. Tear out the rot.', 'Follow the mark to {p}. You will hear them before you see them.'],
    done: [['Is it over? We hid in the cellars and heard the blade sing.', 'You gave us our streets back. {h} will not forget it.'], ['Look at them. Laughing. In the middle of the street!', 'Everything we have left is yours, rider.']],
  },
  colour: {
    ask: [['Past the hills lies {p}. No green, no blue. The people stand there like stone.', 'We have caught a little colour in this jar. Pour it into the bowl under the great tree.', 'Then stand back. I mean it.'], ['Have you seen {p}? Somebody took every colour out of it.', 'This jar holds what we could spare: a bit of sky, two roofs and a tulip.', 'The stone bowl before the dead tree will know what to do.']],
    yes: 'Give me the jar', no: 'Not today', go: ['Do not shake it. It gets excited.', 'Hold it steady on the jumps. Or try to.'], wait: ['The jar goes into the bowl under the great tree in {p}.', 'You still have the jar? I can hear it humming.'],
  },
  crown: {
    ask: [['There is an old world under the leaves, out at {p}. Towers, swallowed by the forest.', 'Something was left on its altar that never belonged to the dead: a crown.', 'Bring it to me and I will see that it is worn again.'], ['My grandfather lost a crown at {p}. He said the trees ate it.', 'He was not a liar. He was just very bad at holding on to things.', 'Would you fetch it?']],
    yes: 'I will find it', no: 'Not today', go: ['Climb if you must. The old floors still carry a bike.', 'Watch the shadows between the towers. They walk.'], wait: ['The crown lies on the altar at {p}.', 'No crown yet? The trees do not give things back by themselves.'],
    done: [['You found it. Look how it shines, after all that time in the dark.', 'I will keep it safe until somebody deserves it. For now I will just try it on.'], ['The crown! And not even bent.', 'You ride like a storm and you carry like a feather.']],
  },
  bring: {
    ask: { bread: [['Fresh out of the oven! This one is for {n} in {p}.', 'It has to arrive warm. How fast is that thing of yours?']], letter: [['I wrote to {n} in {p}. I wrote it eleven times.', 'This is the twelfth. Would you take it before I write another?'], ['This has to reach {n} in {p}, and nobody else may read it.', 'The seal is still wet. Ride before it dries.']], potion: [['{n} in {p} has a cough you can hear from here.', 'Three drops, no more. After four one starts to float.']], flower: [['These only open once a year. I promised one to {n} in {p}.', 'Hold it upright, please. Even when you are upside down.']], book: [['I borrowed this from {n} in {p}. Some years ago.', 'Say nothing about the jam on page forty.']], hammer: [['{n} in {p} ordered this and never came to fetch it.', 'A good hammer should not wait. Take it along?']] },
    yes: 'I will take it', no: 'Not today', go: ['Follow the mark. And thank you!', 'Straight down the hill, you cannot miss it. Well. You can.'], wait: ['{n} is still waiting, over in {p}.', 'You still have {i}? Then ride!'],
    done: { bread: [['Still warm! I can see the steam.', 'I have no idea how you did that and I do not want to know.']], letter: [['For me? With a seal and everything?', 'Oh. Oh! They said yes.']], potion: [['Finally. Three drops, was it? Or four?', 'Ha! I feel taller already.']], flower: [['It is still open. You rode all that way and it is still open.', 'I will put it where everybody can see it.']], book: [['My book! I had given up on it.', 'Is that... jam?']], hammer: [['There it is. Listen to that ring!', 'Now I can finally fix the roof. And the other roof.']] },
  },
  fetch: {
    ask: { potion: [['My knees tell me it will rain. My knees need help.', '{n} in {p} brews something green. Could you bring me a bottle?']], book: [['I am missing one book. Just one. The last page of everything.', '{n} in {p} has it. Would you fetch it for me?']], flower: [['Tomorrow is a big day and I have no flower for it.', '{n} in {p} grows the ones with the golden middle. Please?']], bread: [['I have eaten bread in nine villages.', 'Nothing comes close to what {n} in {p} bakes. I beg you.']] },
    yes: 'I will fetch it', no: 'Not today', go: ['You are a good soul on a loud machine.', 'I will be right here. My feet hurt anyway.'], wait: ['{n} in {p} has what I need.', 'Any luck in {p}?'],
    give: { potion: [['For {n}? The knees again?', 'Take this one. Do not drink it on the way, whatever the colour says.']], book: [['Ah, {n}. Always the last page.', 'Here. It ends well, but do not tell.']], flower: [['For {n}! Then only the best one will do.', 'There. Picked while you blinked.']], bread: [['{n} sent you all this way for my bread?', 'I am not crying. That is flour. Here, take the big one.']] },
    done: { potion: [['Aaah. Listen: no creaking!', 'I could run down the hill. I will not, but I could.']], book: [['The last page! So that is how it ends.', 'Of course. Of course it does. Thank you, rider.']], flower: [['Look at that golden middle. It is perfect.', 'Now I only need to find the courage.']], bread: [['Mmmh. Mm. Mmmmh.', 'Sorry. That means thank you.']] },
  },
  oath: {
    ask: [['You wear a blade and you do not fear heights. Good.', 'Beyond the stars lies a green land, and the dead have taken its villages.', 'I cannot send an army through a hole in the sky. But I can ask you.'], ['My stargazers see a green world past the portals. They also see smoke.', 'Free one of its villages in my name, and come back to tell me of it.']],
    yes: 'You have my word', no: 'Not today', go: ['Then ride. Through a portal, past the stars, and out on the other side.', 'I will leave a light on in the tower.'], wait: ['The green world lies beyond the portals. Free a village there.', 'Any word from beyond the stars?'],
    done: [['So it is true. Streets full of people again, out there past the stars.', 'Kneel. No? Fair enough. Then stand there and be thanked.']],
  },
};
