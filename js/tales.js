// What people say. One line is one talk, | parts its pages. Lines are short: the box holds four rows of pixel letters.
// {n} the errand's other person, {p} a place, {i} the thing carried, {j} the same thing as "the ...", {h} the speaker's own place,
// {a} somebody who lives next door, {q} the next place, {k} a number, {w} what flew away, {m} a message.
// Everything here is dealt like cards (deck.js): new lines go to the END of a list, so that old saves keep their place.
const L = s => s.trim().split('\n').map(l => l.trim().split('|')), W = s => s.trim().split('\n').map(l => l.trim());
export const MEN = ['Aldo', 'Bram', 'Corin', 'Dario', 'Edwin', 'Falk', 'Gus', 'Hale', 'Ivo', 'Joss', 'Kit', 'Leif', 'Milo', 'Nils', 'Otto', 'Pim', 'Rolf', 'Sven', 'Tobin', 'Wim', 'Anselm', 'Jory', 'Osk', 'Perrin'];
export const WOMEN = ['Ada', 'Bea', 'Cleo', 'Dora', 'Edda', 'Fern', 'Greta', 'Hana', 'Ilse', 'June', 'Kaya', 'Lotte', 'Mira', 'Nell', 'Olga', 'Petra', 'Rosa', 'Suri', 'Tess', 'Wilma', 'Yara', 'Zinnia', 'Maud', 'Linnea'];
export const KINGS = ['Aldric', 'Baldur', 'Conrad', 'Edric', 'Godwin', 'Harald', 'Leopold', 'Osric', 'Roderick', 'Theobald', 'Magnus', 'Alaric'], QUEENS = ['Adela', 'Beatrix', 'Isolde', 'Matilda', 'Rosamund', 'Theodora', 'Gisela', 'Rowena', 'Sunniva', 'Elspeth'];
export const ITEM = {
  bread: 'warm bread', letter: 'a sealed letter', potion: 'a green potion', flower: 'a star flower', book: 'an old book', hammer: 'a good hammer', crown: 'the lost crown', jar: 'a jar of colour',
  cheese: 'a loud cheese', kite: 'a paper kite', shoe: 'a left shoe', map: 'an old map', lantern: 'a lantern', honey: 'a jar of honey', ring: 'a wedding ring', chair: 'a very small chair',
  soup: 'a pot of hot soup', pie: 'a steaming pie', ice: 'a block of ice', egg: 'an egg about to hatch', candle: 'a burning candle', news: 'fresh gossip',
};
// what each trade sends out, and who is glad to get it
export const GOODS = {
  baker: ['bread', 'honey', 'letter'], smith: ['hammer', 'ring', 'lantern'], farmer: ['flower', 'cheese', 'honey', 'bread'], woman: ['flower', 'letter', 'lantern', 'shoe'], granny: ['potion', 'book', 'honey', 'chair'], man: ['letter', 'hammer', 'shoe', 'kite', 'chair'],
  priest: ['book', 'potion', 'lantern', 'ring'], king: ['letter', 'map', 'ring', 'cheese'], queen: ['book', 'letter', 'ring', 'chair'], guard: ['letter', 'shoe', 'lantern', 'map'], elder: ['book', 'potion', 'map', 'cheese'], girl: ['flower', 'kite', 'chair'], child: ['letter', 'kite', 'shoe'],
};
export const LIKE = {
  letter: /king|queen|woman|man/, bread: /woman|granny|child|king/, hammer: /smith|farmer|man/, book: /priest|elder|queen/, potion: /granny|guard|farmer/, flower: /woman|girl|queen/, cheese: /king|guard|child|baker/, kite: /girl|child/, shoe: /man|guard|farmer/, map: /guard|elder|king/, lantern: /priest|guard|granny|elder/, honey: /baker|granny|girl/, ring: /smith|woman|man|baker/, chair: /child|girl|king|granny/,
  soup: /guard|granny|elder|priest/, pie: /king|child|girl|smith/, ice: /baker|queen|farmer/, egg: /farmer|girl|elder/, candle: /priest|granny|queen/, news: /woman|baker|granny|man/,
};
// who has it when somebody wants it fetched
export const SOURCE = { potion: /priest|granny|elder/, book: /priest|elder|granny|queen/, flower: /farmer|girl|woman/, bread: /baker/, cheese: /farmer|king|baker/, honey: /farmer|granny|baker/, lantern: /guard|smith|priest/, map: /elder|king|guard/, kite: /child|girl/, shoe: /smith|man|guard/ };

// ---- small talk, by trade ----
export const CHAT = {
  king: L(`
    I have a throne, a crown and nine kinds of cheese.|What I do not have is anybody who can ride like you.
    They told me a rider came through my gate at four hundred.|Do it again. I was looking the other way.
    A king should walk among his people.|Mostly I walk to the baker.
    Heavy is the head that wears the crown.|It is the crown. I had it weighed.
    I signed a law today. Everybody must be nice on Tuesdays.|We will see how it goes and then try Wednesdays.
    That Scroll calls himself a king. Of what? A drawer full of thumbs?
    My great-grandfather built this place on a dare.|The stairs were the second dare.
    I asked the guard to laugh at my jokes. Now he laughs at everything.|It was a very long funeral.
    They want me to have my picture on a coin.|I said: from the left. From the right I look like my aunt.
    Being king is mostly nodding.|Look. Hm. Yes. Hm. That was a new road.
    I had a horse. Lovely animal. No boost whatsoever.
    I gave a speech this morning. Three hours.|The chairs were very moved. Out of the hall.`),
  queen: L(`
    He says he rules the castle.|Ask him where the keys are.
    I watched you come down the hill. You never touched the brakes once.|I approve.
    The view from the tower is the best in the land.|The stairs are the worst.
    I was told to sit still and look royal.|I was also told not to race the goats. I won.
    People bow, and I look at the tops of their heads.|I know every bald spot in this land.
    Scroll sent me an invitation to look at pictures of other queens.|I sent back a picture of my door. Closed.
    My crown has a pocket.|I will not say what is in it. It is toffee.
    You may call me Your Majesty.|Or, if you teach me that flip, whatever you like.
    I have read every book in the castle.|There are four. One of them is about turnips.
    When I was a girl I wanted to be a knight.|Then I saw how they wash.
    The court painter needs three weeks for my nose.|{a} did it with a potato in a minute. It hangs in the hall.
    I do not gossip.|But if I did, I would start with {a} and the ladder.`),
  guard: L(`
    Nobody gets past me.|Except you. Twice. At speed.
    I fought one of the square ones. My sword got stuck between two dots.|It said sorry. I think. It was hard to read.
    I used to jump off ramps too.|Then I took a spear to the fuel tank.
    Quiet night. Quiet morning.|Then you.
    Helmet stays on? Good.|Mine too. Nobody here knows what my hair looks like.
    Halt! Who goes there?|Sorry. I had not said it all day.
    They gave me a spear and a wall. I named the wall.|The spear is just the spear.
    One of Scroll's goons came by. Popup.|Kept jumping out from behind things until I bought a hat.
    I count the riders that come through. One. One. One.|You make it very easy.
    My orders are to stand here until something happens.|You happened. Can I sit down now?
    If you see Captcha on the road, do not stop.|It makes you count bridges until you cry.
    Twenty years at this gate, and it has never once opened by itself.|I admire that.`),
  elder: L(`
    When I was young the hill was just as long.|But we had to walk it.
    Every road here was drawn by somebody who was lost.|That is why they are so pretty.
    Swing light when they are many. Swing hard when they are big.|And do not stand still. That is all I know about fighting.
    Everything out there that is made of squares was a person once.|Be kind. Close the tears and they get their curves back.
    I have forgotten more than you will ever know.|I wish I knew what it was.
    Before Scroll came, people looked up at the sky to see the weather.|Now some of them look down and ask it.
    My beard is older than most bridges.|It has also held up better.
    Sit down, I will tell you a story. No? Always in a hurry.|It had a dragon in it.
    You remind me of myself.|Not the riding. The way you stand there and say nothing.
    They ask me for wisdom all day long. Here is some: bring a coat.
    Six digits guard that Scroll. I have lived ninety years.|I would have tried my birthday first.
    I once met a man who knew the end of the hill.|He would not say. He only asked for new shoes.`),
  priest: L(`
    I ring the bell at sunrise.|On cloudy days I guess.
    There is a tower that goes up into the sky.|I have seen its road. I have not seen anyone finish it on foot.
    Colour is only light that decided to stay.
    The tears let the bits out. First your colours go, then your corners come.|I put that in a sermon. Nobody sang along.
    I pray for rain, the farmer prays for sun.|Somebody up there must be very tired of us.
    I bless anything with wheels for a small coin.|For yours I would want to sit down first.
    Yesterday I preached about patience.|I cut it short. It was taking forever.
    Silence is golden. That is why nobody here can afford it.
    Somebody asked me if the P.H.O.N.E. is evil.|I said: did you hear the bell this morning? No? There you are.
    The choir has three voices.|Two of them belong to {a}.
    I marry people, I bury people, and in between I lend them my ladder.
    You came down out of the sky without wings, holding on to a machine.|I have notes on that. Many notes.`),
  baker: L(`
    Smell that? Rye, honey, a little sea salt.|And I dropped one. Do not look down.
    A rider once caught a loaf from me at full speed.|We never saw the loaf again. Or the arm of my stall.
    Flour is just very patient bread.
    I get up at three. The dough gets up at four.|One of us is lazy and I know who.
    I baked a cake in the shape of your bike.|It fell over when nobody was looking. Very lifelike.
    Everybody wants the crust or the middle. Nobody asks me what I want.|I want a nap.
    Scroll's people say you can look at bread on that thing of theirs.|Look at it! Who LOOKS at bread?
    The secret is butter. The other secret is more butter.
    I sold {a} a bun yesterday. This morning it was back on my shelf.|With one bite gone. We do not talk about it.
    I tried square rolls once. Very easy to stack.|Nobody would touch them. You know. Because of the dead.
    My oven has a name. I will not tell you.|It would be weird if you two talked.
    The king orders nine pies and says they are for guests.|There were no guests.`),
  smith: L(`
    That is no village blade on your back.|Keep it moving and it will never need me.
    Hot iron, cold water, loud noise.|It is a good life.
    A heavy swing after two light ones lifts them right off their feet.|I have seen it. I have also ducked.
    WHAT? You have to speak up. Twenty years of hammering.|No, thank you, I have eaten.
    I looked at your chain while you were talking.|It is perfect. I am a little hurt.
    I made a horseshoe for a horse with five legs.|I did not ask. It paid in advance.
    A nail is a sword that knows its place.
    One of Scroll's goons wanted wheels that go round without going anywhere.|Buffer, the name was. Sat here for a week.
    I could give you spikes. Or a bell. Everybody forgets the bell.
    I burnt my eyebrows off in spring. They came back in autumn.|One of them did.
    {a} asked me to fix a cup. A CUP.|It weighs nine pounds now. Nobody will ever break it again.
    Your exhaust sings in F. My anvil is in G.|If you come by at noon we could do weddings.`),
  farmer: L(`
    The grass grows while you look at it. Go on, look.
    You flattened a whole row of my flowers.|They stood up again. Tough little things.
    I plant in spring, I pick in autumn.|In between I watch you fly over.
    My cow has seen you jump. No milk for two days.|Then it was cream.
    A scarecrow is a man who is good at his job.
    I grew a turnip as big as a child.|We sent it to school by mistake. It did quite well.
    The hill is steep. I plant potatoes up here and pick them up in {q}.
    My rooster wakes up at noon. We are a relaxed house.
    Lag came through my field on that slow machine of his.|My snails passed him. They will not stop talking about it.
    Rain today, sun tomorrow. Or the other way round.|I have been doing this for forty years.
    I do not need that P.H.O.N.E. thing. I have a goose.|It also screams at me all day for no reason.
    See that fence? It keeps the sheep in.|The sheep laugh about it at night.`),
  woman: L(`
    My cousin threw a net into that sea.|A hand threw it back.
    We hang the washing out and by noon it smells of clouds.
    If you see a red cape in a tree, that is not ours.|Oh. It is yours.
    Your boots are dirty. I am not saying anything.|I am only looking at the boots and then at the floor.
    I have three brothers and one of them can cook.|We all know which house to visit.
    {a} says you are a hero. {a} also says the moon is a lamp.
    I can carry six buckets. I choose to carry two.|Let them wonder.
    I waved at you last week. You were upside down.|I think you waved back. Or you were falling.
    Clickbait stood at my door: 'You will NEVER believe what is in this sack!'|It was a sack.
    My husband talks to the bees.|They are the ones who come home on time.
    We had a dance last night. {a} danced with the broom.|The broom led.
    If you are going to {q}, tell them nothing.|They will know what it means.`),
  granny: L(`
    Eat something, dear. You are thin as a lance.
    In my day the dead stayed dead.|They had manners. And curves.
    I knitted a cape once.|It did not flutter half as well as that one.
    I am ninety-one. I have no time for short stories.|So. It was a cold spring...
    I had a bike too, dear. It had one wheel and we called it a barrow.
    You drive too fast.|I would drive faster. But you drive too fast.
    My knees can feel rain, my elbow can feel visitors.|My left ear just itches.
    I put a cookie in your pocket while you were not looking.|Do not ask how old it is. It is polite.
    That boy Mute came to my door. Sweet child, not a word.|I talked for three hours. He took notes.
    I have outlived two kings, four roosters and a bridge.
    You are not wearing a scarf. I can wait.|I can wait all day, dear.
    They told me Scroll has all the pictures in the world.|Does he have one of my cat? No? Then he has not.`),
  girl: L(`
    Is it true that you fell from space?|Did it hurt?
    I am going to have a bike too.|Mine will have wings AND a horn.
    I counted all the flowers.|There are a lot.
    I can jump over the well. I did it twice.|The third time I was IN the well.
    I drew you. This is you, this is the bike, this is a shark.|There was space left.
    When I am big I will be queen. Or a smith. Or a goose.
    I have a frog. Its name is Sir.|Not Sir something. Just Sir.
    {a} says girls cannot ride down the hill backwards.|{a} is going to look so silly.
    My big sister looks at that P.H.O.N.E. all day.|I stood on my head next to her for an hour. Nothing.
    Do you ever run out of road?|I ran out of road once. It was a duck pond.
    I know a secret and I am not telling.|It is about cake. That is all I am telling.
    If I had a cape I would never use a door again.`),
  child: L(`
    Whoa. WHOA. Is that a real sword?|Can I hold it? No? Just the handle?
    The zombies are SO cool. They look like my building blocks.|Do not tell Mama I said that.
    I saw a ship in the sky!|Papa says it was an airliner. Papa is no fun.
    Vroom.|Vroom vroom.|That is all I wanted to say.
    I lost a tooth! Then I found it. Then I lost it again.|It is somewhere in your bike.
    Can you beat everybody in the whole world?|Can you beat my mama?
    My stick is also a sword. And a horse. And today it is a fish.
    I held my breath until you landed.|I had to lie down.
    Why is the sky blue and why is my soup not?
    I am not scared of Scroll.|I am only a bit scared of his thumbs.
    I ate a bug.|It was on purpose.
    We played hide and seek yesterday.|I think {a} is still in the barrel.`),
  man: L(`
    Big sky today.|Same as yesterday. I like it.
    They say there is a hand in the sea as big as a hill.|I say: do not shake it.
    Head down, wings in, and you fall like a stone.|I tried it off the barn. The hay was a good idea.
    I have been leaning on this wall since spring.|If I go, it goes.
    My wife says I never listen.|Or something like that.
    I am building a boat. Up here, yes.|One day the sea will come. Then who is laughing?
    I bet my hat that you would crash today.|Take your time. I have other hats.
    You know what this place needs? A second bench.|I have said it at every meeting. There was one meeting.
    I gave up the P.H.O.N.E. nine days ago.|Did you know we have a mountain? It is right THERE.
    Autoplay came through and told me a story. Then another. Then another.|I got home in March.
    I am not lost. I live here.|I only forgot which house.
    The fish in that river are this big.|No. This big. My arms are too short to be honest.`),
};
// what anybody may say, whatever the trade
export const ANY = L(`
  That Scroll sits behind a door with six digits.|Six! I can hardly remember my own door, and it has none.
  He takes your evening first. Then your morning.|One day you look up and it is spring, and you missed the cake.
  Some of his goons carry a digit each, they say.|Sewn into the coat. I would check the pockets first.
  Swipe came past at noon. Left, right, left, right.|Nobody can talk to somebody like that.
  Cookie seems nice. Offers you something sweet.|And then knows where you live.
  Ping rode through at four in the morning.|Ping. Ping. Ping. I have not forgiven him.
  Glitch lost a race last week by winning it twice.
  Spam followed me home with nine hundred letters.|I have won a goat. Nine hundred times.
  They race on bikes now, those goons.|Eight of them, all looking at their own front wheel.
  My uncle has a P.H.O.N.E. We put a hat on it.|Now he talks to the hat. It is a start.
  Popup is the short one. You close the door, he is at the window.
  I heard that Scroll has never seen the end of anything.|There is always one more, he says. Poor devil.
  If you race Lag, say goodbye before the start.|He will hear it at the finish.
  Mute is the best of them. Knits. Never says a bad word.
  They say Scroll fears three things: sunlight, dinner time, and an empty battery.
  {a} still owes me a goose.|I am not angry. I just mention it every day.
  Do not tell {a} I said this, but that hat was a mistake.
  In {q} they put raisins in everything.|I am not saying anything else about {q}.
  If you go to {q}: do not mention the bridge.
  {a} and I have not spoken in a year.|Neither of us remembers why. It is going very well.
  I went to {q} once. They have the same sky there. I checked.
  They have a statue in {q}. It is of the man who made the statue.
  {a} walks in circles when thinking. That path over there is all {a}.
  Somebody in {q} sold me a horse that was two goats.
  I like how you stop. It is so sudden.
  You have grass in your exhaust. No, leave it. It suits you.
  There is a bug on your visor.|It looks happy. I think it chose you.
  Your cape is on fire.|No. It is the light. Sorry. I always wanted to say that.
  I heard you before I saw you. Then I saw you. Then you were gone.|That was Monday.
  Is it hard, what you do? It looks hard.|I once fell off a chair.
  You always land on your wheels. My cat would like to talk to you.
  You could take the road, you know.|There is one. We were so proud of it.
  They say the hill has no end.|So what is it leaning on?
  Nice weather for falling out of the sky.
  I dreamt I was a hill. Everybody rode down on me.|It was fine, really.
  Today I did nothing, and I was not even finished by evening.
  A cloud looked at me funny this morning.
  I have a stone in my shoe since Tuesday.|We have grown close.
  There is a word for people like you. I forgot it.|It had wheels in it.
  I tried to count the stars. I got to eleven.|Then I got into an argument with the eleventh.
  I would come with you, but I have soup on the fire.|I do not. I am scared. But it sounded better.
  They say you can hear the sea if you hold a boot to your ear.|You can mostly smell it.
  Nobody asks me how I am.|I am fine. But nobody asks.
  I found a button. If you lost a button, I found it.|If you did not, I also found it.`);
// only in the green world, and only on the hill
export const HERE = {
  green: L(`
    You came through the hole in the sky? With the bike?|We only ever get hail through it.
    That tower goes up forever. We use it to hang the washing on. The lower part.
    There is an iron giant past the hills. It knelt down before I was born.|It has not asked for anything yet.
    The bit rot always starts at the corners. That is why our houses have so few.
    Every free village lights a fire at night. I count them from the roof.|I need more fingers each week. That is your fault.
    I met a stone woman in the grey places. Still pretty. Not very chatty.
    The dead walk eighteen steps a second. We walk twenty.|Always stay two steps ahead, my mother said.
    We had a wall against the dead. They liked it. It was made of squares.`),
  hill: L(`
    The castle stands on the hill and the hill stands on what?|I lie awake.
    Another castle past the next cities. And one more behind it.|Somebody up there has a mould.
    A big white bird with windows flew over us. It had wheels. I waved.
    You jump over castles? We build the towers higher every year.|It is not about you. It is a bit about you.
    Travellers say there are holes in the sky further down.|I say: close the door, it is drafty.
    The desert is only three songs away if you ride. It is a whole winter on foot.
    Those glass towers down the hill, all full of floors and nobody in.|You have been inside? Through the WINDOW?
    The moat was a mistake. We keep forgetting it is there.`),
};
export const AFTER = L(`
  You closed the tears in {h}.|There is a loaf on every table with your name on it.
  I slept under the floor for a month.|Last night I slept under the stars. Thank you.
  The birds came back the same day you did.
  I had the bit rot, you know. Three weeks.|I could only walk in four directions. Try buttering bread like that.
  When I was one of them I had four colours. FOUR.|One of them was the outline.
  Do I still look blocky to you? Be honest.|My elbows had corners, rider. Corners!
  My husband came back with all his colours.|I had hoped they would forget the moustache.
  We renamed the square after you. The round one, of course.
  I remember nothing of that time. Only that I was very hungry and very flat.
  There is one square left on my heel. I keep it. It is warm in winter.
  The children play tears and rider now.|Nobody wants to be the tear.
  I walked through a door yesterday. First try! No bumping.
  When you are eight bits you cannot blink. Three weeks, rider.|I am still catching up.
  Everybody in {h} is up to date again. I mean alive.
  My shadow came back a day after me. We do not talk about where it was.
  They found my hat in the tear. It has a lower number of dots now.
  I bit {a}. When I was, you know. We are fine now.|I brought flowers. {a} brought a helmet.
  We are painting the houses again. Every colour we have, just because we can.
  I used to say good morning to nobody. Now I say it to everybody.|It takes until noon.
  Do you hear that? Nothing. No groaning.|Well, {a}. But that is the back.
  I had two frames, rider. Left foot, right foot. That was my whole life.
  The dog knew me at once. Corners and all.
  My soup stood on the stove the whole time. I ate it.|I am a survivor.
  You did not have to come. Nobody has to come.|That is why we will tell it for a hundred years.`);

// The dead have the bit rot: they fall apart into big square dots, and nobody can stop talking about it. One of these lines
// ends every errand's talk. people: sixteen bits and proud of it, the dead: only eight.
export const WEIRD = {
  ask: W(`
    And do not ask me why they look like that. All squares. My eyes hurt.
    They look weird, rider. Like somebody sewed them on a cushion.
    We are sixteen here, thank you very much. They are only eight.
    You will know them. They look like a mosaic that lost an argument.
    One of them waved at me. I counted his fingers. It was one block.
    The priest calls it the bit rot. I call it ugly.
    If it is made of big square dots, it is not from here.
    They move funny, too. As if somebody left out every second drawing.
    I once saw one up close. I still do not know which part was the face.
    My boy thinks they are cute. My boy needs glasses.
    Somebody drew them in a hurry, if you ask me.
    They have corners where a person should have cheeks.
    I tried to hug one. It was like hugging a staircase.
    You cannot even insult them. They have no ears. Only two dots at the side.
    A painter came to paint one. He was done after twelve strokes.
    They are so low in detail. I do not mean it badly. Yes, I do.
    From far away they look fine. From very, very far away.
    I squinted and it was my uncle. I stopped squinting and it was gravel.
    One of them turned round and was gone. No side view! They forgot the side.
    Whoever made them ran out of colours. And of patience.
    They look like something you would find at the bottom of a toy box.
    If you stand still they think you are a wall. Being polite, I moo.
    I would say they are ugly, but there is not enough of them to be ugly.
    My knitting has more stitches than that fellow over there.`),
  go: W(`
    And if one stares at you: the two yellow squares are the eyes.
    Do not laugh at their looks. Well. A little.
    They burst into little squares. Sweep up after yourself.
    It is not catching. Probably. Do your hands look square to you?
    Mind the big ones. Same squares, more of them.
    If you start to see the world in four colours, come home.
    They cannot see you well. You have far too many colours.
    Hit them hard. They are only eight bits.
    If you meet one, count its corners. It keeps you calm.
    Do not take one home. They do not fit through round doors.
    And bring back all your curves, will you?
    They have trouble with stairs. They think it is family.
    Do not let one touch your cape. It took me a week to get the squares out.
    You will hear them first. It sounds like someone chewing dice.
    Should you lose an arm, look for the block with fingers painted on.
    They go in straight lines. You have a handlebar. Use it.`),
  wait: W(`
    Did you see them? Tell me they do not look weird.
    I looked again this morning. Still square.
    One stood on the hill all night. I took it for a chimney.
    My neighbour tried to draw one. Took nine dots.
    I dreamt I had corners. Hurry, please.
    They were howling again. Even that sounds chunky.
    A crow landed on one. It thought it was a wall.
    I saw one try to sit down. There is no drawing for that. It just stopped.
    The dog fetched a square this morning. We buried it. The square.
    One of them bowed to me. Or it was missing the upper row.
    I think two of them are the same one. Same dots. Look at the knee.
    I waved at one and it waved back an hour later. Slow and blocky.
    One got stuck in the fence. It looked like part of the fence.
    My aunt says beauty is on the inside. I have seen the inside. More squares.`),
  done: W(`
    And you kept all your colours! Not one square on you.
    You came past the blocky ones? In that cape? Brave.
    There is a square stuck in your wheel. No. I do not want it.
    Did they look as silly up close? I knew it.
    Hold still. You have a bit of zombie on your shoulder. One bit.
    I heard one of them fell over and turned into gravel.
    Honestly, who makes something that square and lets it walk?
    Sixteen beats eight. I have always said so.
    You smell a bit of pixels. It will wash out.
    Were they rude? They look rude. It is the eyebrows. They have none.
    One followed you to the gate. It is still working out the corner.
    I am glad you are round again. Were you ever square? I forget.
    Take a cloth, wipe off the dots, sit down. You have earned it.
    They tell me the big one looked like a wardrobe with opinions.
    Shake yourself out before you come in, please. We just swept.
    I would rather fight ten geese than one of those. Geese have edges too, but fewer.`),
  free: W(`
    It is so good to have round cheeks again. Touch them. Go on.
    I was a zombie for a week. I could not even sit down. No drawing for it.
    I can see BLUE again! Do you know how much blue there is?
    You should have seen me. Three colours and a mouth full of squares.
    We found the smith under a pile of dots. He says he is fine.
    My thumbs are back! I had none. Eight bits is not enough for thumbs.
    I have a side again! Look! I can turn! For weeks I was only a front.
    I said 'ouch' just now, in lower case. It felt wonderful.
    I had one frame for being surprised, and I was so surprised, rider.
    Whoever drew me had no idea about noses.
    I stepped on my own foot and it was a different shape than the other. Bliss.
    There are still dots in my soup. They taste of nothing at all.`),
  hill: W(`
    They say the dead out there are made of squares. Who comes up with that?
    A traveller drew me one of those zombies. I asked him to finish it.
    I hear they only walk eighteen steps a second. How rude.
    Be glad you live here. Everybody has smooth cheeks on this hill.
    My cousin past the portals writes that the zombies look weird. Like bathroom tiles.
    If you ever meet a square man, do not shake his hand. It comes off.
    They say past the stars even the dead are low on dots. Poor things.
    A singer from out there says the zombies groan in eight bits. Hard to dance to.
    I have seen a drawing of one. I thought it was the plan for a shed.
    They say you can stack them. Who tried that?
    My sister saw one through a portal. She says: weird, and then: square.
    Do you know why they are square? Round costs extra.
    I would not let one in. Think of the corners. Think of the furniture.
    A zombie with only two eyebrows' worth of dots. In total. Imagine.
    If they ever come here, we put them round the garden. As a wall.
    A trader sells little squares as 'real zombie'. I think it is gravel.
    You have been out there? Did they really look like that? On purpose?
    They say one of them wrote a poem. It was a rectangle.
    Our cook made square dumplings for a joke. Three people fainted.
    Sixteen bits up here, my friend. Every one of us. Feel that chin.`),
};
export const STATUE = ['...', 'Cold as stone. The eyes seem to follow the light.'];
// "not today": what they answer, and what he can say
export const LATER = L(`
  Another time, then.
  Fair enough. The hill is long, you will be back.
  I will be here. I am always here.
  No? I will ask somebody slower.
  I see. Busy being fast.
  Good. Fine. I will just stand here, then. With my problem.
  That is what the last rider said. He was a goose.
  Think about it while you are upside down.
  Understood. I will look at you sadly as you leave.
  You said no very politely. I will tell everyone.
  Then I shall do it myself.|I will not. But I feel better.
  Hm. My mother said never to trust anybody with that many wheels.
  All right. The offer stands. So do I. My feet hurt.
  You will think of me at the next ramp. They all do.`);
export const NO = ['Not today', 'Maybe later', 'Some other time', 'My bike says no', 'I am in a hurry'];
// somebody who brings back the crown before anybody asked
export const FOUND = L(`
  Where did you find that crown? We thought it was lost for good.|You bring it back without even being asked. That deserves a song.
  Is that... it IS. The old crown. My knees are shaking.|You just carry it around? In a bag? You wonderful fool.
  Nobody told you to look for that, did they?|Then you are either very honest or very curious. We pay for both.`);

// ---- errands ----
export const TALE = {
  free: {
    ask: L(`
      You there, with the blade! {p} has fallen.|The bit rot got them. They walk the streets, slow and hungry and terribly square.|Each of them hangs on a tear in the air. Shut it, and they fall. Will you go?
      We hear moaning when the wind turns. It comes from {p}.|Good people lived there. Close the tears and they will be people again.
      My sister lives in {p}. Lived. I do not know.|The world is torn open there and bits of it fall out. Please close it.
      {p} did not come to market. Nobody. Not even the man with the eels.|Then somebody saw them from the ridge. All corners. Will you shut those tears?
      I have a list of places that do not answer any more. {p} is new on it.|I would very much like to cross it out again. Would you help me?
      They had the best band in the land, over in {p}. Now they only groan. In time, but still.|Close the tears, rider. Give us the band back.
      You want something worth your while? Go to {p}.|The air is ripped there and the dead lean out of it. Sew it shut. With the sword.`),
    yes: ['I will free it', 'I will close the tears', 'Leave it to me'],
    go: L(`
      Keep moving, and never let them close in behind you. The bow reaches far.
      Sword for the crowd, bow for the far ones. Come back in one piece.
      Cut the tear, not the people. The people are in there somewhere.
      Go now, while the light is good. They are less square by day. Slightly.
      Ride through the middle first. It thins them out and it looks wonderful.
      There is a roof or two you can stand on. They never learned ladders.`),
    wait: L(`
      {p} still groans at night. Close the tears.
      Follow the mark to {p}. You will hear them before you see them.
      Not yet? I left a chair free for everybody in {p}. It is a lot of chairs.
      The wind came from {p} this morning. It smelled of dust and corners.
      One tear at a time, rider. {p} has waited this long.`),
    done: L(`
      Is it over? We hid in the cellars and heard the blade sing.|You gave us our streets back. {h} will not forget it.
      Look at them. Laughing. In the middle of the street!|Everything we have left is yours, rider.
      I opened the shutters and there was a morning outside.|A whole one. With birds. That was you, was it not?
      You came all that way for people you had never met.|Now you have met us. I am sorry about the noise. We are dancing.
      Count us, rider. Go on. Everybody is here.|Even the man with the eels.`),
  },
  colour: {
    ask: L(`
      Past the hills lies {p}. No green, no blue. The people stand there like stone.|We have caught a little colour in this jar. Pour it into the bowl under the great tree.|Then stand back. I mean it.
      Have you seen {p}? Somebody took every colour out of it.|This jar holds what we could spare: a bit of sky, two roofs and a tulip.|The stone bowl before the dead tree will know what to do.
      A painter came back from {p} in tears. There was nothing left to paint.|We all gave something for this jar. I gave the red of my door. Will you take it there?
      They say Scroll drank the colours of {p}. In one long evening, looking down.|This jar is the medicine. It goes into the bowl under the great tree.
      In {p} it is always four in the afternoon in November.|Take this jar. There is a whole June in it. The bowl is under the tree.
      Do you know what a tomato looks like in {p}? Like a stone. So does the mayor.|Pour this jar into the old bowl there, and let us see who wakes up first.`),
    yes: ['Give me the jar', 'I will carry it', 'Let us paint it back'],
    go: L(`
      Do not shake it. It gets excited.
      Hold it steady on the jumps. Or try to.
      If it leaks you will have a very pretty leg.
      Do not open it on the way. The last one gave us a pink cow.
      Keep it out of the sun. It thinks it is a rival.`),
    wait: L(`
      The jar goes into the bowl under the great tree in {p}.
      You still have the jar? I can hear it humming.
      {p} is still grey. I can see it from the roof. Or I can not, that is the point.
      My door is still white, rider. I gave that red for a reason.
      The bowl, the tree, the jar. In {p}. It is really not many steps.`),
  },
  crown: {
    ask: L(`
      There is an old world under the leaves, out at {p}. Towers, swallowed by the forest.|Something was left on its altar that never belonged to the dead: a crown.|Bring it to me and I will see that it is worn again.
      My grandfather lost a crown at {p}. He said the trees ate it.|He was not a liar. He was just very bad at holding on to things.|Would you fetch it?
      Every old song about {p} ends with a crown on a stone.|I am tired of the song. I would like to have the crown.
      Somebody ruled the world from {p} once. Now ivy does.|The ivy has no use for a crown. Bring it here?
      I bet {a} a barrel that there is a crown in {p}.|Now {a} wants to see it. So do I, to be honest. And then the barrel.
      Out at {p} there is an altar, and on it lies a thing that glitters at night.|It keeps my owl awake. Please go and get it.`),
    yes: ['I will find it', 'One crown, coming up', 'The trees had it long enough'],
    go: L(`
      Climb if you must. The old floors still carry a bike.
      Watch the shadows between the towers. They walk.
      It is a crown. It is round and it is gold. You cannot miss it. The rest is square.
      Do not put it on. People start asking you about taxes.
      Look for the altar. If something growls, that is not the altar.`),
    wait: L(`
      The crown lies on the altar at {p}.
      No crown yet? The trees do not give things back by themselves.
      My owl still cannot sleep. {p}, rider. The altar.
      I have already told people about the crown. Please do not make me a liar.
      Somewhere in {p}, a squirrel is wearing it right now. I just know it.`),
    done: L(`
      You found it. Look how it shines, after all that time in the dark.|I will keep it safe until somebody deserves it. For now I will just try it on.
      The crown! And not even bent.|You ride like a storm and you carry like a feather.
      It is smaller than in the song. Everything is.|But oh, look at it. Look at it!
      There is moss in it. And a snail. Good morning, snail.|We will crown somebody who does not mind.
      So it was all true. The towers, the altar, the lot.|I owe my grandfather an apology. And you a fortune.`),
  },
  bring: {
    ask: {
      bread: L(`
        Fresh out of the oven! This one is for {n} in {p}.|It has to arrive warm. How fast is that thing of yours?
        {n} in {p} swears nobody bakes like me.|I would like to keep it that way. Take this loaf there?
        This loaf came out in the shape of a heart. I did not do it on purpose.|But {n} in {p} should have it. Say it was on purpose.
        {n} in {p} ordered a loaf in spring. It is a long way. It is a very good loaf by now.|Would you take the fresh one instead?`),
      letter: L(`
        I wrote to {n} in {p}. I wrote it eleven times.|This is the twelfth. Would you take it before I write another?
        This has to reach {n} in {p}, and nobody else may read it.|The seal is still wet. Ride before it dries.
        {n} in {p} asked me a question last summer.|Here is the answer. It is one word. I needed the time.
        My pigeon refuses to fly to {p}. It says you are faster. It does not say it nicely.|This letter is for {n}. Please?`),
      potion: L(`
        {n} in {p} has a cough you can hear from here.|Three drops, no more. After four one starts to float.
        This is for {n} in {p}. For the back. Or the front. I forget.|It is green, so it helps against something.
        {n} in {p} has not slept for a week. This will do it.|Do not smell it. Do not smell it before a ramp.
        I finally got the recipe right! It only smoked for an hour.|{n} in {p} has been waiting. Would you take the bottle?`),
      flower: L(`
        These only open once a year. I promised one to {n} in {p}.|Hold it upright, please. Even when you are upside down.
        {n} in {p} says nothing beautiful grows on this side.|Take this over, and then look very closely at that face.
        Somebody left {n} in {p} without a word. A flower says it better.|Not from me! Say it is from the hill.
        This one grew through the floor of my kitchen. It wants out.|{n} in {p} has a garden and a good heart. Take it there?`),
      book: L(`
        I borrowed this from {n} in {p}. Some years ago.|Say nothing about the jam on page forty.
        I have finished this and I am still crying. Now it is the turn of {n} in {p}.|Why should I be the only one?
        {n} in {p} is learning to read. This one has only short words.|And a very good drawing of a cow.
        This book must not stay here. It has been telling people how it ends.|{n} in {p} knows how to handle it.`),
      hammer: L(`
        {n} in {p} ordered this and never came to fetch it.|A good hammer should not wait. Take it along?
        This hammer belonged to the father of {n} in {p}. I put a new handle on it.|And a new head. But it is the same hammer.
        {n} in {p} has been hitting nails with a shoe.|I cannot sleep because of it. Please deliver this.
        Best hammer I ever saw. It should go to somebody who hits things for a good reason.|That is {n} in {p}. Would you?`),
      cheese: L(`
        This cheese is for {n} in {p}. Ride upwind.|I mean it. Upwind.
        We made this cheese nine years ago and we have been afraid of it since.|{n} in {p} asked for it. By name. It has a name.
        {n} in {p} won this at our fair. Guessed how many holes.|There are none. It is all cheese. A cruel trick, really.
        The cheese has to go to {n} in {p}. Today.|It has started to move towards the door by itself.`),
      kite: L(`
        I made this kite for {n} in {p}. There is never any wind here.|You bring your own wind, I noticed.
        {n} in {p} lost a kite to a dragon. Or a tree. The story changes.|Here is a new one. Would you take it along?
        This kite flew off from {p} and landed on my roof. It has '{n}' written on it.|And 'please bring back'. So.
        The tail is made from my old trousers, but do not tell {n}.|It is for the big day in {p}. Will you bring it over?`),
      shoe: L(`
        {n} from {p} danced here last night and left in a hurry.|This is the left shoe. Imagine the walk home.
        I have made one shoe. I will make the other next year.|{n} in {p} cannot wait. Would you take this one there?
        This shoe flew in through my window. I know only one person who kicks that hard.|{n}, in {p}. Kindly give it back.
        {n} in {p} has two right shoes. I have two left ones. We are both limping.|Take this over and let there be peace.`),
      map: L(`
        This map shows where {n} from {p} buried the good spoons.|I found it in my roof. I have dug a little. It is not mine. Take it back.
        {n} in {p} gets lost on the way to the well.|I drew a map. Well, house, well, house. Would you take it over?
        An old map of the whole hill. It is mostly an arrow pointing down.|{n} in {p} collects them.
        Here is the way round the dead, all drawn in. {n} in {p} asked for it.|The squares are the dead. The other squares are houses. Hm.`),
      lantern: L(`
        {n} in {p} is afraid of the dark and too proud to say so.|Give this and say that I had one too many.
        The path behind {p} has eaten three people's ankles.|{n} walks there every night. This lantern would help.
        We borrowed this lantern from {n} in {p} for one night. It was a long night.|It was four years. Please give it back quietly.
        I put a new wick into this. It will burn till spring.|{n} in {p} reads at night. Tell nobody what.`),
      honey: L(`
        The bees gave more than we can eat. One jar is for {n} in {p}.|Keep the lid on. They follow it.
        {n} in {p} has lost their voice. Honey helps.|Though {a} says we should wait a week and enjoy it.
        This honey is from the bees that live in the clock tower. It is very punctual honey.|For {n} in {p}. Will you?
        {n} in {p} and I had a fight. This is the end of the fight.|It is a jar of honey. I was wrong. Do not tell them that part.`),
      ring: L(`
        I made this ring for {n} in {p}. The wedding is soon.|Do not lose it. Do not try it on. You are trying it on.
        {n} in {p} wants to ask somebody something, and needs this for it.|I know who. I have promised not to say. It is HARD.
        This rolled out of a fish. There is a name in it: {n}. And {p}.|The fish was no help at all.
        {n} from {p} left this ring here to be made bigger.|It is bigger now. So is {n}. Love is a cook.`),
      chair: L(`
        This is a very small chair. It is for {n} in {p}.|I do not know why. I was told not to ask. I am not sleeping well.
        I read the drawing wrong. Inches, feet. It happens.|{n} in {p} has already paid for the chair. Good luck.
        {n} in {p} has a cat that thinks it is the mayor.|It needs a chair. For the meetings. Would you take it?
        Everybody in {p} has a chair, except the shortest.|I heard that and I went straight to my workshop. For {n}, please.`),
    },
    yes: ['I will take it', 'It is as good as there', 'Strap it on'],
    go: L(`
      Follow the mark. And thank you!
      Straight on, you cannot miss it. Well. You can.
      Two hands on the bars, please. And one on {j}.
      Tell {n} hello. Tell them it was my idea. Everything.
      If you fall, fall on the other side.
      It is not heavy. It only feels heavy because I believe in you.
      Good. I will tell people it is already there.`),
    wait: L(`
      {n} is still waiting, over in {p}.
      You still have {j}? Then ride!
      That is {j} there, on your bike. It should be in {p}.
      I had a dream that {n} was standing at the gate in {p}, looking at the road.
      I see you, and I see {j}. One of you is in the wrong place.
      Did you forget where? {p}. Who? {n}. What? THAT.`),
    done: {
      bread: L(`
        Still warm! I can see the steam.|I have no idea how you did that and I do not want to know.
        For me? The good one? With the crust?|I will share it. Later. With the people I tell about it.
        Mmmh. That is a loaf that has seen the world.`),
      letter: L(`
        For me? With a seal and everything?|Oh. Oh! They said yes.
        One moment. I read slowly when I am nervous.|...|Ha! HA! I knew it!
        I know that handwriting. I would know it from space.|Thank you. I will read it when nobody is looking.`),
      potion: L(`
        Finally. Three drops, was it? Or four?|Ha! I feel taller already.
        It is green and it bubbles. Just like the last one.|I liked the last one. I could hear colours.
        Down it goes. Hm. Hmmm.|It tastes like a pond. That is how you know it works.`),
      flower: L(`
        It is still open. You rode all that way and it is still open.|I will put it where everybody can see it.
        Nobody has ever sent me a flower at four hundred.|Look, it bent a little. It has your hairstyle now.
        For me? Who... no. Do not tell me.|Tell me. No! Do not.`),
      book: L(`
        My book! I had given up on it.|Is that... jam?
        A book! Do you know how long the evenings are here?|I have been reading the same barrel for a month.
        Ah, that one. I will hide it before anybody asks to borrow it.`),
      hammer: L(`
        There it is. Listen to that ring!|Now I can finally fix the roof. And the other roof.
        Look at the balance. Like holding a small, angry bird.|Thank you. Stand back a little.
        I have been using a turnip. It was a dark time.`),
      cheese: L(`
        Oh. OH. I can smell it with my eyes.|It is perfect. Put it down slowly.
        Is that the nine year old? They let it out?|Quick, inside. Before it sees the cows.
        Finally. The mice have been asking.`),
      kite: L(`
        It is even better than the one the dragon took!|It was a dragon. It WAS.
        Look, it pulls already! It wants up!|You know how that is, right?
        Can I tie it to your bike? Just for one lap? Just ONE?`),
      shoe: L(`
        The left one! I have been going round in circles.
        It fits. Of course it fits. It is my shoe.|I thought this would feel more like a fairy tale.
        One shoe. Good. That is half of what I need.|I am an optimist. I am a barefoot optimist.`),
      map: L(`
        So THAT is where the well is.|I have been drinking out of a horse trough. The horse was very kind.
        Aha! See this cross here? That is where we stand.|I have found us, rider. We are saved.
        It is upside down. No. I am.|Beautiful. I will hang it up and never go anywhere.`),
      lantern: L(`
        Light! Wonderful. Not that I was afraid.|The dark was afraid of ME.
        Now I can see what I have been eating.|Oh. Oh no.
        I will hang it at the crossing. Somebody is always out late.|Mostly you.`),
      honey: L(`
        Is that from the clock tower bees?|You can taste the quarter hours.
        Honey! I said I would never talk to them again.|I will start again tomorrow. It is very good honey.
        You carried honey at that speed? The inside of your bag must be a tragedy.`),
      ring: L(`
        It shines. It really shines. My hands are wet.|All right. All right! I am going to ask. Tomorrow.
        That is it. That is the ring.|Would you stand behind me when I do it? You look like courage.
        I thought it was gone. I was looking at sheep one by one.|You have no idea what you saved me from.`),
      chair: L(`
        It is... very small.|It is perfect. Do not ask.
        The chair! Now we can finally begin.|You did not see anything. Good day.
        I will be honest, I ordered a table.`),
    },
  },
  fetch: {
    ask: {
      potion: L(`
        My knees tell me it will rain. My knees need help.|{n} in {p} brews something green. Could you bring me a bottle?
        I sang all night and now I sound like a gate.|{n} in {p} has something against gates. Would you go?
        I have a wart that has started to give advice.|{n} in {p} has the right drops. Quickly, please. It is bad advice.
        There is a potion in {p} that lets you sleep like a stone. {n} makes it.|I have a neighbour who plays the flute. Please hurry.`),
      book: L(`
        I am missing one book. Just one. The last page of everything.|{n} in {p} has it. Would you fetch it for me?
        I told the children I had read it. Now they ask questions.|{n} in {p} owns a copy. Please. They are getting suspicious.
        In {p} there is a book about people like you. {n} reads from it on Sundays.|I would like to know how you end. Or do you not?
        My table wobbles. I need a book of exactly the right thickness.|{n} in {p} has one. It is about philosophy, I think.`),
      flower: L(`
        Tomorrow is a big day and I have no flower for it.|{n} in {p} grows the ones with the golden middle. Please?
        I forgot a birthday. Not a small one.|Only a flower from {n} in {p} can save me now.
        I want to plant something that is not a turnip. Just once.|{n} in {p} has star flowers. Would you bring me one?
        I dropped my hat on the last flower here. It was a heavy hat.|{n} in {p} still has some. Do not say why.`),
      bread: L(`
        I have eaten bread in nine villages.|Nothing comes close to what {n} in {p} bakes. I beg you.
        Our baker is on holiday. In the kitchen. He is just sitting there.|Could you get a loaf from {n} in {p}?
        I made my own bread. We use it to hold the gate open.|{n} in {p} knows how it is done. One loaf, please?
        My doctor says no bread. My doctor lives far away.|{n} in {p} lives closer. Ride quietly.`),
      cheese: L(`
        I have the wine, I have the grapes, I have a problem.|{n} in {p} has the cheese. Would you go and get it?
        There is a mouse in my house that has not eaten for days. It is staring at me.|Please bring a cheese from {n} in {p}.
        They have a cheese in {p} that makes grown people cry.|I have not cried in years. {n} would sell you one.
        I said I could tell any two cheeses apart, blindfolded. It is on Friday.|I need to practise. {n} in {p} has the hard one.`),
      honey: L(`
        My bees have left me. They wrote no note.|{n} in {p} still has some honey. Would you ask for a jar?
        I need something sweet to say something bitter.|A jar from {n} in {p} would do. Please.
        A bear lives behind my house. We have an agreement.|I am out of honey. {n} in {p} is not. Do you see my situation?
        Somebody told me honey keeps forever. I ate it in one night.|{n} in {p} has more. I will be strong this time.`),
      lantern: L(`
        My candle went out in the cellar and now I hear breathing.|It might be mine. {n} in {p} has a good lantern. Please?
        I want to read what is written on the underside of the bridge.|{n} in {p} has the only lantern that burns in the wet.
        The moon is not doing its job this month.|{n} in {p} would lend me a lantern. If somebody brought it.
        My goat only comes home if there is a light in the window.|{n} in {p} has a spare lantern. I miss my goat.`),
      map: L(`
        I have been walking for three days and I am still in {h}.|{n} in {p} draws maps. Would you get me one?
        I inherited half a map. It says 'dig'.|The other half is with {n} in {p}. You see where I am going.
        {a} says {p} does not exist. I need proof.|{n} in {p} has a map with {p} on it. Bring it and we will see who laughs.
        I would like to know what lies behind the hill. Without going there.|{n} in {p} has a map. It is the perfect hobby.`),
      kite: L(`
        There is wind today and I have no kite. Do you know how that feels?|{n} in {p} makes the best ones. Please?
        I want to send a message to the clouds. It is private.|I need a kite from {n} in {p} for that.
        My little one has not laughed since the harvest.|{n} in {p} has a kite with a silly face on it. You see?
        I told everybody that I can fly. I need a very large kite.|Or a normal one. {n} in {p} has a normal one.`),
      shoe: L(`
        A dog took my left shoe and ran all the way to {p}.|{n} got it off him. Would you bring it back to me?
        I have one shoe and a wedding at noon.|{n} in {p} has my size. The left one. Please!
        They found my shoe in {p}. I have never been to {p}.|{n} has it. Bring it here, and ask no questions. I have enough.
        I left my shoe with {n} in {p} as a deposit.|I have forgotten for what. Could you get it back?`),
    },
    yes: ['I will fetch it', 'Be right back', 'Consider it fetched'],
    go: L(`
      You are a good soul on a loud machine.
      I will be right here. My feet hurt anyway.
      Say that I sent you. Unless they are angry. Then say {a} did.
      Do not let {n} talk you into tea. It takes four hours.
      I would hug you, but the exhaust.
      Thank you. I have a very good feeling. Or it is hunger.`),
    wait: L(`
      {n} in {p} has what I need.
      Any luck in {p}?
      I am not impatient. I am just standing here, looking at you, impatiently.
      It is {n}, in {p}. Not the other {n}. That one bites.
      Did you go to {p} yet? Your wheels look very clean.
      Nothing? No. I can see that. Your hands are very empty. All right.`),
    give: {
      potion: L(`
        For {n}? The knees again?|Take this one. Do not drink it on the way, whatever the colour says.
        One bottle for {n}. If it starts to whistle, ride faster.`),
      book: L(`
        Ah, {n}. Always the last page.|Here. It ends well, but do not tell.
        {n} wants THIS one? Hm. I took {n} for more of a cookbook person.|Bring it back. They never bring it back.`),
      flower: L(`
        For {n}! Then only the best one will do.|There. Picked while you blinked.
        Tell {n} it likes water, light and compliments.`),
      bread: L(`
        {n} sent you all this way for my bread?|I am not crying. That is flour. Here, take the big one.
        This one is for {n}. And this one is for you. And this one fell, but it is fine.`),
      cheese: L(`
        {n} is brave. Here. Hold it away from your face.
        For {n}? This is the last one. The others got away.`),
      honey: L(`
        Honey for {n}, of course. Let me ask the bees.|They say yes. That one says no, but he is always like that.
        Take the jar. If you hear buzzing, that is not the bike.`),
      lantern: L(`
        Tell {n} to turn the little wheel. And to give it back this time.
        For {n}? Here. It flickers when somebody lies. It is a very lively lantern.`),
      map: L(`
        A map for {n}. North is up. Mostly.
        Tell {n} the brown spot is not a lake. It is coffee.|Although I would not swim in either.`),
      kite: L(`
        For {n}! Do not hold it out while you ride.|We lost a postman that way.
        This is my second best kite. The best one is over the sea by now.`),
      shoe: L(`
        So this belongs to {n}! I had grown soup herbs in it.
        Tell {n} the dog says sorry. The dog is not sorry.`),
    },
    done: {
      potion: L(`
        Aaah. Listen: no creaking!|I could run down the hill. I will not, but I could.
        Bottoms up. Oh. OH. It has a second taste.`),
      book: L(`
        The last page! So that is how it ends.|Of course. Of course it does. Thank you, rider.
        Perfect. Exactly thick enough.|I might even read it. No. Let us not go mad.`),
      flower: L(`
        Look at that golden middle. It is perfect.|Now I only need to find the courage.
        It smells like the first day of something.`),
      bread: L(`
        Mmmh. Mm. Mmmmh.|Sorry. That means thank you.
        I will eat it slowly. I have eaten it. What did I say?`),
      cheese: L(`
        I am crying. It works! It really works!
        It is watching me. A cheese with character.|Tonight we find out who eats whom.`),
      honey: L(`
        The bear will be so happy. And so will my door.
        One spoon a day. That is the plan.|Where is a bigger spoon?`),
      lantern: L(`
        Aha! There is somebody in my cellar. It is {a}.|{a} has been living there since spring.
        How bright it is! I look terrible. Thank you.`),
      map: L(`
        So that is what is behind the hill. More hill.|I have always said so.
        It says 'you are here'. How do they KNOW?`),
      kite: L(`
        It has a face! Look at that silly face!|It looks a bit like {a}.
        Up, up, up! There it goes. You must feel like that all day.`),
      shoe: L(`
        My shoe! Hello, shoe.|It has been somewhere. It has changed.
        Left foot in. Right foot in. I am a whole person again.`),
    },
  },
  oath: {
    ask: L(`
      You wear a blade and you do not fear heights. Good.|Beyond the stars lies a green land, and the dead have taken its villages.|I cannot send an army through a hole in the sky. But I can ask you.
      My stargazers see a green world past the portals. They also see smoke.|Free one of its villages in my name, and come back to tell me of it.
      A king is only as good as the word somebody keeps for him.|There is a world behind the portals that needs a friend. Will you free one village there?
      I have a flag, and nobody out there has ever seen it. That is not why I ask.|People are turning into squares past the stars, rider. Go and free a village.
      I offered my knights the job. They asked if there would be stairs.|You do not ask. Fly through a portal, free one village, and come back.`),
    yes: ['You have my word', 'I swear it', 'For the squares, then'],
    go: L(`
      Then ride. Through a portal, past the stars, and out on the other side.
      I will leave a light on in the tower.
      Take care out there. And if they have cheese, take notes.
      The whole court will be looking up tonight. Please do not make us wait till dessert.`),
    wait: L(`
      The green world lies beyond the portals. Free a village there.
      Any word from beyond the stars?
      The light in the tower is still on. Oil is not cheap, rider.
      My knights ask every day how you are doing. From a chair.`),
    done: L(`
      So it is true. Streets full of people again, out there past the stars.|Kneel. No? Fair enough. Then stand there and be thanked.
      You kept my word for me. That is the hardest kind to keep.|From today there is a chair for you at my table. Near the cheese.
      A whole village! And you did it with one sword and that noise?|I shall have it painted. The noise too.`),
  },

  // ---- the younger ones ----
  // against the clock
  hot: {
    ask: {
      soup: L(`
        {n} in {p} is ill and only my soup helps. Only HOT.|Can you be there before it stops steaming?
        I bet {n} in {p} that soup can travel. Hot.|There is a lot of money in this pot, rider.
        The secret of this soup is that you eat it at once. {n} is in {p}. You see the problem.`),
      pie: L(`
        I promised {n} in {p} a pie that burns the tongue.|It is burning now. It will not burn for long. Go?
        This pie is for {n} in {p}. A cold pie is an insult there.|There was a war about it once. A small one.
        Pie for {n} in {p}! It left the oven this very moment.|Look at it steam. Every puff is time, rider.`),
      ice: L(`
        They have no winter in {p}, and {n} has never seen ice.|This is my last block. It is getting smaller while we talk.
        {n} in {p} wants cold drinks for a feast. This is the cold part.|If you are slow, it is just the drinks part.
        I carved a swan for {n} in {p}. Now it is a duck.|If you leave this minute it will still be a duck.`),
      egg: L(`
        This egg wants to hatch, and it thinks the first face it sees is its mother.|That should be {n} in {p}, not you. Hurry!
        Do you hear the tapping? That egg belongs to {n} in {p}.|If it opens on the road you will have a goose for life.
        {n} in {p} has waited all year for this egg.|It has started to wobble. I would not brake if I were you.`),
      candle: L(`
        The flame in {p} went out. {n} needs a new one from ours.|It has burned for a hundred years. It has a few minutes left.
        This candle is for {n} in {p}. It must arrive burning.|Yes, on a motorbike. I know how it sounds.
        We light {n}'s lamp in {p} from this one every year. By foot it goes out every year.|So we thought of you.`),
      news: L(`
        I know something about {a}. {n} in {p} must hear it first.|It is good for a few minutes. Then everybody knows. GO!
        Fresh gossip, still warm. For {n} in {p}.|I cannot shout that far. I have tried.
        {a} did it! {a} really did it! Quick, tell {n} in {p}.|Before that Clickbait gets there and ruins it.`),
    },
    yes: ['Hold my helmet', 'It is already gone', 'I will not even brake'],
    go: L(`
      Why are you still here? GO!
      Go go go go go!
      The clock is running. I am not. You are. GO!
      Do not say goodbye. No time. Goodbye!
      Every word I say costs you a second. Sorry. Sorry again. RIDE!`),
    wait: L(`
      You are HERE? With {j}? Why are you here?!
      {p}! {n}! Now! I am shouting because I care!
      Did you turn round to ask something? The answer is GO.
      I can see it getting old from here. RIDE!`),
    done: {
      soup: L(`
        Ow! HOT! Ow. Oh, that is good. Ow.|You did it. I have burnt my tongue and I have never been happier.
        It is still bubbling! Quick, a spoon! Any spoon! That is a shovel. Fine!
        Steam! Real steam! Come here, warm your hands on it. You earned it.`),
      pie: L(`
        It burns! It burns! Wonderful.|That pie was in an oven when I last blinked.
        Listen to the crust. It is still crackling.|We will save you a slice. We will try. No promises.
        A hot pie! The peace holds! Tell everybody, the peace holds!`),
      ice: L(`
        It is cold! It is hard! It is... I licked it. I am thtuck.
        So THAT is winter. How do people live in that?|Again! Bring more! No, wait, I am cold.
        It is still a duck! I can see the beak!`),
      egg: L(`
        Shhh. It is opening. Oh! Oh, look at you.|It said 'peep'. It means me. I am a mother. I am a FARMER, but still.
        Just in time! Turn round, rider, do not let it see your face.|There. Hello, little one. Mama is here.
        It hatched in my hand. It looked at me, and then at your bike.|It has already chosen. I am sorry. Do you like geese?`),
      candle: L(`
        It is burning! You rode like that and it is BURNING?|How? No. Do not tell me. I like it better as a wonder.
        Careful, careful... there. The lamp is lit. Another year.|You may blow out the candle. Make a wish.
        One little flame, all the way over the hill.|My grandmother did it on foot. It took her nineteen tries.`),
      news: L(`
        No! NO! {a}? With the LADDER?|Say it again. Slowly. I want to enjoy it.
        I am the first to know? The very first?|Out of my way, rider. I have a whole street to visit.
        Ha! I knew it! I always said so! I never said so. But I will now.`),
    },
    cold: {
      soup: L(`
        Cold soup. Hm.|In some places that is a dish. We are not in one of those places.
        There is a skin on it. You could ride on that skin.|Well. The spoon stands up by itself. That is something.`),
      pie: L(`
        It is cold. We do not talk about the war. We do not talk at all.|Fine. A little something for the way. It is still pie.
        I knocked on the crust. Somebody inside knocked back.|You tried. Here, take this.`),
      ice: L(`
        This is a bucket of water.|A very nice bucket of water. I will tell the children it was a swan.
        Thank you for the... wet bag. I am sure it was very cold once.`),
      egg: L(`
        That is no egg. That is a goose. And it is looking at you with love.|Congratulations. I will take it for the weekends.
        Too late. It hatched somewhere on the road, and now it goes 'vroom'.`),
      candle: L(`
        It has gone out. It smokes a little. It smells of trying.|We will rub two sticks together. That is how they did it a hundred years ago.
        No flame. But a warm wick! I will tell people it was close.`),
      news: L(`
        I know. Everybody knows. {a} told me. In person.|But you told it better. Here, for the effort.
        Old news, rider. There is already a song about it. With a dance.`),
    },
  },
  // somebody wants to see something
  jump: {
    ask: {
      air: L(`
        They say you can stay up in the air for {k} seconds.|I say nobody can. Show me. I will watch from here.
        I have never seen anybody fly. Not properly. {k} seconds would be enough for me.|Would you? For an old dream?
        {a} bets you cannot stay up for {k} seconds. I bet you can.|I have already spent the money. Please jump.
        The birds here are getting lazy. Show them how it is done.|{k} seconds in the air. Then come back and we will look at their faces.
        I count very slowly. One... two... I want to get to {k} before you land.|Will you jump that far?`),
      flip: L(`
        I closed my eyes the last time you did it. I was scared for you.|Turn over once more, all the way round. This time I will look. I promise.
        {a} says a bike cannot turn over in the air and land on its wheels.|{a} also says that about cats. Would you show us?
        Do you know what is missing on this hill? Somebody upside down.|One flip, please. A clean one. And land on the wheels, my heart is weak.
        I paint. I can do a bike from the left and from the right. But never from below.|One flip, slowly. Well. As slowly as you can.
        My soup is boring, my work is boring, {a} is boring.|Do a flip, rider. Just one. I need this.`),
    },
    yes: ['Watch this', 'Keep your eyes open', 'Easy'],
    go: L(`
      I am looking. I am not blinking. Go on.
      There is a good spot, I put a mark on it. Take a long run at it.
      I will stand right here and hold my own hand.
      Wait, let me get my hat. So I can throw it.
      Should I scream when you go up, or when you come down?`),
    wait: L(`
      I am still looking up. My neck hurts.
      Was that it? No? I thought that was only a bump.
      I blinked. Please say you have not done it yet.
      More speed, I think. I do not know much, but more speed.`),
    done: L(`
      Did you SEE that? Of course you did. You were there.|I threw my hat. I do not know where it is. I do not care.
      I counted out loud and {a} counted along. We both cried a bit.
      For a moment nobody in {h} breathed. Then everybody clapped. Even the goose.
      I will tell my grandchildren. First I need children. But then!
      My mouth was open the whole time. I swallowed something. It was worth it.
      So that is what the sky is for.`),
  },
  // things that flew away
  catch: {
    ask: {
      ideas: L(`
        I had {k} ideas this morning. Good ones! Then I opened the window.|There they fly. Would you catch them before somebody else has them?
        Do you see those lights with the wings? My ideas. All {k} of them.|I shook my head too fast. Please bring them back.
        For thirty years, not one idea. Today {k} at once, and off they went.|You are quick. I am begging you.`),
      wishes: L(`
        I blew on a flower and all my wishes flew away. {k} of them.|One was a pony. Can you catch them? Please?
        I made {k} wishes at once. {a} says that is not allowed. Now they are flying off!
        My wishes! I only wanted to look at them! There are {k}, with little wings.`),
      dreams: L(`
        I fell asleep with the window open. Now {k} dreams are out there somewhere.|One of them has me in it without trousers. Hurry.
        My best dreams got out. {k} of them, glowing, with wings.|I have been awake ever since. Would you?
        Every night I dream of flying, and last night the dreams flew without me.|There are {k}. You know how to catch things.`),
      bugs: L(`
        My lamp bugs are out! {k} of them! I cannot find the door without them.|They like speed. Ride close and they jump on.
        I raise lamp bugs. It is a quiet trade. Somebody slammed a door.|{k} are missing. Would you gather them?
        Those {k} lights over there belong in this jar.|I only wanted to count them. Now I can count them from very far away.`),
      jokes: L(`
        I had {k} jokes ready for the feast. The punchlines flew off.|Without them I am just a man telling people about a horse. Help me!
        My punchlines! {k} of them! I laughed too early and they got scared.
        Do you know the one about the bishop and the eel? Neither do I. Not any more.|The end of it is out there, with {k} others. Please.`),
    },
    yes: ['I will catch them', 'Open the jar', 'All of them'],
    go: L(`
      Just ride through them. They are softer than they look.
      Follow the lights! They always fly the same way. Away.
      Do not talk to them. Especially not to the third one.
      Be gentle. They are still young.
      If one gets into your helmet, do not think about it. It will think for you.`),
    wait: L(`
      I can still see some {w} out there. Glowing at me. Mocking me.
      Not all of them yet. I counted twice. It did not take long.
      Those were not all my {w}. One is missing. The rude one.
      My jar is so empty, rider.`),
    done: L(`
      All of them! My {w}! In you go. In! No, you too.
      You smell of light. Is that all of them? It is! Oh, thank you.
      They are a bit shaken. One of them wants to ride again.|I said maybe on Sunday.
      I will never open that window again. I will open it tomorrow. But carefully.
      My {w} are back, and one more than before. I think it is yours.|Do you want it? It is about cake.`),
  },
  // the message that nobody passes on right
  echo: {
    ask: L(`
      I must stay here, but the news must not. Tell {n} this, word for word:|'{m}'|And tell {n} to pass it on.
      You have ears? Good. Listen. '{m}'|Tell {n}. {n} tells the next one. That is how we do it here. It always works.
      We have a system. I tell you, you tell {n}, and so on. Nothing ever gets lost.|The message is: '{m}'
      Important! '{m}'|Say it to {n}. Exactly like that. Last time there was some trouble with a goat.
      I have lost my voice, nearly. So please tell {n} for me:|'{m}'|Can you remember that?`),
    yes: ['Word for word', 'I have a good memory', 'Tell me again. No? Fine'],
    go: L(`
      Do not change a word! It is not far. {n} is right over there.
      Say it to yourself on the way. Quietly. People look.
      Good. I feel informed already.
      {n} is easy to find. Look for somebody who is not listening.`),
    wait: L(`
      {n} is still waiting for the message. '{m}' It is not hard!
      Did it get through? It always gets through.
      Go to {n}. Before I forget it myself.`),
    mid: L(`
      Say that again? '{m}' Good gracious.|{n} has to know. Quick! Word for word!
      I see. '{m}' It was only a question of time.|Tell {n}. I would go myself, but I am standing so well here.
      Hm? Speak up. Ah! '{m}'|Pass that on to {n}. And do not add anything. People always add things.
      '{m}' You heard it from me.|No, wait. I heard it from you. Tell {n}.
      So. '{m}' I will write it down later.|You had better take it to {n}. Exactly as I said it.
      '{m}' That is what you said, yes?|I have excellent ears. {n} must hear this at once.`),
  },
  riddle: {
    ask: L(`
      Halt. I have a riddle, and nobody here is left who has not heard it.|You have a face like a fresh page. Want to try?
      I collect wrong answers. I have two hundred.|Will you give me one? Or even a right one?
      Before you ride on: something for the head. It is the thing under the helmet.
      {a} needed a week for this one. A WEEK. How fast are you without wheels?
      I dreamt up a riddle last night. I woke myself up laughing.|Are you ready for it?
      It is said that Scroll cannot solve a single riddle. He always looks up the answer.|What about you?`),
    yes: ['Ask me', 'I am ready', 'Try me'],
    right: L(`
      Right! Who told you? Nobody? Hm. Under that helmet somebody is at home.
      Correct. I had hoped you would need longer. I brought a chair.
      Yes! That is it! Not even {a} knew that. Well. {a} knew it, but later.
      ...Right. Now I need a new riddle. Do you know how long that takes?
      Exactly. You may stay clever for the rest of the day.`),
    wrong: L(`
      No. But I like the way you think. If that is what it is.|The answer was: {i}.
      Ha! Number two hundred and one! I will write it down.|It was {i}, of course.
      Wrong. Beautifully wrong. It is {i}.
      Hmm. No. Although... no. {i}. It was {i}.
      That is what {a} said too. We do not speak of it. It is {i}.`),
  },
  look: {
    ask: L(`
      There is something big out there. I can only see the top of it, and only on Sundays.|Ride there, look at it, and tell me what it is?
      My eyes are not what they were. They were never much.|There is a thing behind those hills. Go and be my eyes?
      {a} and I have been arguing for eleven years about what stands out there.|Neither of us has gone to look. Would you?
      I am writing a book about the great things of this land. From my kitchen.|I have come to a place I know nothing about. Would you have a look at it?
      A traveller told me about something enormous. Then he stopped, and ate, and left.|I cannot sleep. What IS it? Go and see. Please.`),
    hill: L(`
      I have never seen another castle. People say they are all the same.|Ride to {p} and tell me what it looks like?
      My cousin built {p}. That is what my cousin says. I would like to know what it looks like.|Before I praise it.
      We want to build a new tower and we have no ideas.|Go and look at {p}. What have they done there? Do not say I asked.
      The rulers of {p} say theirs is prettier. I am very calm about it.|Go there and look. Then tell me the truth. Gently.
      I am painting all the castles of the hill. I have never left this yard.|{p} is next. What does it look like?`),
    yes: ['I will take a look', 'I am curious too', 'Lend me your eyes, then'],
    go: L(`
      Look at it properly! From the front. Then come back and tell me.
      Remember three things about it. I will only ask for one.
      Do not bring a piece back. Just the look of it.
      Take your time. Not too much. I am old. I am getting older while you stand there.`),
    wait: L(`
      Have you seen it? No? I can wait. I have been guessing for years.
      I have sharpened my pencil. Twice. It is quite short now. Go and look!
      What does it look like? You do not know yet? Then what are you doing here?`),
    back: L(`
      You are back! And? AND? What does it look like?
      Sit down. No, stand. Tell me. What is it?
      Wait, I will close my eyes. Now. What did you see?
      I have the pencil ready. Describe it.`),
    done: L(`
      That is... yes. YES. I can see it. I will not sleep tonight either, but for joy.
      I knew it! {a} said it was a big cow. ELEVEN years!
      How wonderful. And how awful to dust.|Thank you for your eyes. You can have them back.
      Oh, that goes into the book. Chapter one. No, chapter two. Chapter one is my kitchen.`),
    wrong: L(`
      Really? That is what {a} always says. And {a} is always wrong.|Something in your voice tells me you were not looking.
      Hm. A shepherd came by just now and told it differently. With his hands.|Thank you for the ride, anyway.
      I have drawn it the way you said. It fell over. On the paper.|Never mind. Here, for the fuel.`),
  },
  hunt: {
    ask: L(`
      Every night there are more of them. I count them instead of sheep.|I do not fall asleep. Put down {k} blockheads for me?
      The dead have trampled my cabbages into squares. SQUARES.|I want {k} of them turned back into dots.
      You with the sword: is it only for looking good?|Show me. {k} of the square ones, anywhere you like.
      My granny made a rule: for each one that scares the hens, {k} have to go.|One scared the hens. You see how it is.
      We hang up a lantern for every blockhead that falls. We have {k} lanterns left over.|It would look so nice.
      I want to walk to {q} without being chewed on. Is that too much?|If there were {k} fewer of them, I would dare it.
      I hear they come from holes, and that you make holes in THEM. I like that.|{k} would be a good number.`),
    yes: ['Consider them dots', 'With pleasure', 'Point me at them'],
    go: L(`
      Anywhere you like. They all look the same anyway.
      Riding them over counts too. I am not picky.
      Count along! I will count from here. I hear quite well.
      Take the big sword. Do you have a bigger one? No? That one, then.`),
    wait: L(`
      I heard some fall. Not enough of them. It sounded like a few.
      I still see corners on the horizon.
      The hens are still nervous. {k} in all, that was the rule.
      How many is it now? Do not lie. I have lanterns.`),
    done: L(`
      I heard every single one. Pock, pock, pock. Like hail. Wonderful hail.
      The hens laid eggs again. ROUND ones.
      I walked to the corner today. A normal one, on a house. Nothing bit me.
      All the lanterns are up. Come tonight and look. It is you, up there, in lights.
      You are not even dirty. Only a bit dotted. Thank you, rider.`),
  },
};
// what the message becomes on its way: four times, and what the last one says to it
export const ECHO = L(`
  The cheese is ready at noon.|The geese are ready at noon.|The geese are ready for the moon.|The geese have landed on the moon.|On the MOON? And nobody is bringing them bread?|I will bake all night. Somebody has to think of those geese.
  The bridge is out, take the ford.|The bride is out, take the lord.|The bride ran out and took the lord.|The bride ran out with the sword.|Finally! A wedding worth going to.|Where are my good shoes? Both of them?
  Supper is late, the stove is cold.|Supper is great, the stove is gold.|Somebody stole the golden stove.|Somebody ate the golden stove.|That will have been my brother-in-law.|I will get the salt.
  I need my ladder back by Sunday.|I need my adder back by Sunday.|The adders are all back on Sunday.|Sunday is cancelled. Snakes.|No Sunday? No bells? No aunt?|Tell the snakes that they are welcome here.
  The well is low, save the water.|The whale is low, save the water.|A whale is loose, save yourselves.|A whale has taken the well.|And today of all days I wanted to wash my socks.|Fine. The whale can have the well. But I want the bucket back.
  Choir practice is at eight.|Fire practice is at eight.|The fire is at eight, be on time.|They burn the choir at eight.|About time. Have you ever heard them sing?|I will bring sausages. I mean: how terrible.
  A goon was seen on the road.|A goose was seen on the road.|A goose is racing on the road.|A goose has won the race.|I KNEW that goose had it in it! I had a coin on it!|What about that Swipe? Second? Ha!
  Your coat is mended, come and get it.|Your goat is mended, come and get it.|Your goat has ended. Come and get it.|The goat is dead. Long live the goat.|I never even had a goat.|And now I miss it so much.
  There will be rain, take in the hay.|There will be a train, stay away.|A train comes through here every day.|The train is here. It wants to stay.|I do not know what a train is. Is it big?|I will put on more potatoes. Just in case.
  The mill needs more flour sacks.|The mill needs more flower hats.|Everybody needs a flower hat.|The law says: flower hats for all.|At last a law that suits me!|Does it? Be honest. From the side?`);
export const THING = { ideas: ['ideas', 'idea'], wishes: ['wishes', 'wish'], dreams: ['dreams', 'dream'], bugs: ['lamp bugs', 'lamp bug'], jokes: ['punchlines', 'punchline'] };
// the question | the right answer | two wrong ones (| ... more pages of the question come first, marked with >)
export const RIDDLE = L(`
  >It has a mouth and never eats.|>It has a bed and never sleeps. What is it?|a river|my uncle|the guard
  >The more of them you take, the more you leave behind.|>What are they?|footsteps|cheeses|bad jokes
  >It has many teeth and has never bitten anybody.|>What is it?|a comb|a polite wolf|Granny
  >It goes up the hill and down the hill and never moves.|>What is it?|the road|a lazy goat|the fog
  >What gets wetter the more it dries?|a towel|the sea|a biscuit
  >It is full of holes and still holds water.|>What is it?|a sponge|my roof|a flute
  >It has one eye and cannot see a thing.|>What is it?|a needle|a pirate|the moon
  >If you say its name, it is gone.|>What is it?|silence|soup|the baker
  >It has a neck and no head, two arms and no hands.|>What is it?|a shirt|a zombie|a bottle
  >Long in the evening, short at noon, and it is afraid of clouds.|>What is it?|your shadow|a nap|the queue at the well
  >It flutters all day and never leaves its pole.|>What is it?|a flag|a tired bird|a very bad fisherman
  >It belongs to you, but everybody else uses it more.|>What is it?|your name|your bike|your patience
  >Light as a feather, and the strongest man cannot hold it for ten minutes.|>What?|his breath|a grudge|a cat
  >Full by day, empty by night, and it always comes as a pair.|>What is it?|a shoe|the inn|a bucket
  >It lies in your pocket, weighs almost nothing, and eats whole evenings.|>What is it?|the P.H.O.N.E.|a biscuit|a hole
  >Six in a row, and only one king knows them. He told nobody, because nobody asked how he is.|>What are they?|the digits of a passcode|his six friends|his toes
  >Round at the start, round at the end, and it never gets dizzy.|>What is it?|a wheel|a cheese|the mayor
  >What walks on two legs, has four colours, and gets stuck in corners?|a blockhead|a painter|a chair
  >It can fill a whole room and takes up no space at all.|>What is it?|light|my aunt|an apology
  >The more there is of it, the less you see.|>What is it?|the dark|cake|advice`).map(p => ({ q: p.filter(s => s[0] === '>').map(s => s.slice(1)), a: p.filter(s => s[0] !== '>') }));
// what the giants of the green world and the castles of the hill look like, for whoever was sent to look
export const SIGHT = {
  ring: 'A huge ring, split in half', hand: 'A hand, open to the sky', dish: 'A big iron ear', spine: 'A backbone, long as a street', drill: 'A drill, stuck in the hill', walker: 'An iron giant on its knees', mast: 'A mast without a ship', pods: 'Iron seeds, all shut', skull: 'A skull with a view', block: 'A dam without a lake', skeleton: 'A whale, mostly bones',
  fairy: 'White, with thin blue towers', fort: 'Honey yellow, fat and round', ruin: 'Broken arches and no roof', ice: 'Pale blue, pointed like ice', sun: 'Golden domes in the sand', east: 'Curved roofs, one on another',
};
