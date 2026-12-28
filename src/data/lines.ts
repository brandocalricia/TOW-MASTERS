// Everything the boat drivers say at the 'clean' and 'medium' language levels; the 'wild' level is in lines-wild.ts.
// A line is either one string, or [with swearing, clean twin].
// Ids come from driver + tag + position, and tools/audio/check.ts proves that every text has its own recording.
import type { DriverId } from '../audio/audio.ts';

export type LineTag =
  | 'start' | 'respawn' | 'bigair' | 'perfect' | 'combo' | 'signature' | 'nearmiss' | 'hazard' | 'hazardL' | 'hazardR' | 'rail' | 'sketchy' | 'saved'
  | 'fall:solid' | 'fall:landing' | 'fall:wobble' | 'fall:signature' | 'fall:rail' | 'record' | 'goal' | 'secret' | 'show' | 'monster' | 'monsterfight' | 'rareevent'
  | 'map:pine' | 'map:coral' | 'map:redrock' | 'map:neon' | 'map:glacier' | 'map:sunken' | 'map:storm'
  | 'rain' | 'snow' | 'fog' | 'wind' | 'squall' | 'night' | 'golden' | 'idle' | 'power' | 'shield' | 'smash';
export type RawLine = string | [string, string];
export interface DriverDef { name: string; title: string; lines: Record<LineTag, RawLine[]> }

const earl: Record<LineTag, RawLine[]> = {
  start: ["Rope's tight. Expectations are not.", "Hang on. That's the whole lesson.", "Motor started first try. Bad omen.", "Let's go scare some fish.", ["All right. Let's do something dumb as hell.", "All right. Let's do something real dumb."], "I got half a tank and no plans.", "Try to stay on the wet side up."],
  respawn: ["Back up. Good. I only turned around once.", "You done swimming?", "Fish said hello.", "Round two. Same water.", "Shake it off. You're dripping on my schedule."],
  bigair: ["Huh. That was up there.", ["Damn. Birds had to go around.", "Well. Birds had to go around."], "Saw your shadow leave without you.", "I had time to eat a sandwich.", "That's higher than my truck.", ["Hell, I lost you in the sun.", "Shoot, I lost you in the sun."], "Bring me back some weather.", "Tower wants to know your flight number."],
  perfect: ["That was clean. I'm uncomfortable.", "Smooth. Like store-bought butter.", "Didn't even wake the trout.", "Well. I got nothing mean to say.", ["That was damn near pretty.", "That was mighty near pretty."], "Do that again so I can pretend I saw it.", "I'd clap, but I'm steering."],
  combo: ["You just keep going, don't you.", "That's a lot of tricks for one breath.", "I ran out of fingers.", "Somebody stop this. Or don't.", ["Holy crap, there's more.", "Holy mackerel, there's more."], "I've had marriages shorter than that.", "Save some for the ride home."],
  signature: ["I don't know what that was. I liked it.", "They got a name for that? They shouldn't.", ["What in the hell was that?", "What in the heck was that?"], "My grandpa warned me about that move.", "That one goes on the bait shop wall.", "I've seen a catfish do that once."],
  nearmiss: ["That was close. For the other thing.", "Could've shaved with that.", ["You missed it by a gnat's ass.", "You missed it by a gnat's whisker."], "I closed my eyes. How'd it go?", "Little closer and you'd owe it dinner.", ["Damn near married that one.", "Darn near married that one."], "Insurance man just sat up in bed."],
  hazard: ["Something up ahead. Probably hard.", "Heads up. That ain't soft.", "Obstacle. Consider not hitting it.", "That up there is real. Go around.", "Don't aim at it. Folks aim at it."],
  hazardL: ["On your left. Don't argue.", "Left side's taken."],
  hazardR: ["On your right. It was here first.", "Right side's no good."],
  rail: ["Look at that. Free sanding.", "That'll take the varnish off.", "I tie boats to those, you know.", ["Slicker than snot, that.", "Slicker than soap, that."], "Never seen anyone use one as a road."],
  sketchy: ["That landing had a lot of opinions.", "You landed. We'll leave it there.", ["Ugly as hell. Still counts.", "Ugly as sin. Still counts."], "I've docked better with no engine.", "Points for finding the water.", "That was mostly elbows."],
  saved: ["How are you still up?", "That was a fall that changed its mind.", ["Well, I'll be damned.", "Well, I'll be darned."], "Rope did most of that.", "I'd already started turning the boat."],
  'fall:solid': ["It was right there. It's been there for years.", "You hit the one thing out here.", "That's on the map, you know.", ["That thing kicked your ass and never moved.", "That thing whupped you and never moved."], "I'll send it a card.", ["Hell of a way to stop.", "Heck of a way to stop."], "Found it.", "All this water. You picked that.", "I'd have gone around, but I'm no artist.", "Well, it didn't see you coming either."],
  'fall:landing': ["Water's supposed to go under you.", "That's one way to check the depth.", "Good jump. The rest was a crime.", ["You landed like a damn piano.", "You landed like a dropped piano."], "Board goes on the bottom. Common mistake.", "Trout gave it a two.", "I felt that in my coffee.", "Missed the landing. Landed the missing.", ["That was a big old sack of nope. Damn.", "That was a big old sack of nope. Yep."]],
  'fall:wobble': ["You were doing nothing, and it still went wrong.", "Ripple got you. Dangerous ripple.", "Tipped over like a cheap lawn chair."],
  'fall:signature': ["Almost had it. Almost had none of it.", "Great start. No ending."],
  'fall:rail': ["Rail's still there. You ain't.", "Slid right off. Like my mortgage."],
  record: ["New record. Don't let it go to your hat.", "That's your best yet. I checked twice.", ["Best damn run on this boat.", "Best darn run on this boat."], "Write that down. In pen."],
  goal: ["That's one off the list.", "Job done. I'll tell the fish."],
  secret: ["Huh. Thirty years, never saw this place.", "Don't tell nobody. I fish here.", "Well now. That ain't on the chart."],
  show: ["Look up. That one's free.", "Folks pay good money to see that."],
  monster: ["Something big under us. Ain't a log.", "Fish finder just says no.", "Don't look down. I did.", ["I ain't paid enough for that damn shadow.", "I ain't paid enough for that shadow."], "Water's gone quiet. I hate that."],
  monsterfight: ["Told them. Told them for thirty years.", ["That is one big ugly son of a gun. Damn.", "That is one big ugly son of a gun."], "I'm gonna need more motor."],
  rareevent: ["Well. You don't see that on a Tuesday.", "I'm not reporting that. Too much paperwork.", "Nobody's gonna believe us. Good."],
  'map:pine': ["Pine Hollow. I know every stump by name."], 'map:coral': ["Water's too clear. Fish can see me."], 'map:redrock': ["Redrock. Say something dumb, hear it twice."],
  'map:neon': ["City water. Don't swallow any."], 'map:glacier': ["That ice was here before my knees went."], 'map:sunken': ["Whole town underwater. Taxes stayed up."], 'map:storm': [["I said fish the lake. Hell, no. The ocean.", "I said fish the lake. Oh, no. The ocean."]],
  rain: ["Rain. Now we're both wet.", "Good fishing weather. We're wasting it."], snow: ["Snowing. On a boat. My choices led here."], fog: ["Can't see a thing. Same as my retirement.", "I'm steering by smell now."], wind: ["Dust in my teeth. Tastes like home."], squall: [["This weather's pissed at somebody.", "This weather's mad at somebody."], "That wave had a zip code."],
  night: ["Dark out. Steer by the screaming.", "Past my bedtime. Past yours too.", "Stars are out. Hook's still baited."], golden: ["Pretty light. Makes the falling look nicer."],
  idle: ["You can do a trick any time now.", "I'm just driving a person around.", "Nice day for standing there.", "Had a dog that did more tricks. Asleep.", "Fuel ain't free.", "I'll just talk to the motor, then.", ["Wake me up when something happens, damn it.", "Wake me up when something happens, will you."], "Sandwich is gone. Now I'm watching you."],
  power: ["Shiny thing. Finders keepers.", "I don't know what's in that. Works, though."], shield: ["That bubble just paid for itself."], smash: ["Shark ate it. I'm not getting involved."],
};

const randy: Record<LineTag, RawLine[]> = {
  start: ["Big mullet, big air, let's GO!", "It's show time, superstar!", "Rope's hot, motor's hot, move it!", ["Let's kick some ass out there!", "Let's kick some butt out there!"], "Nineteen eighty-six called! It wants a show!", "Turn it up! All of it!", "Smile! Somebody's always filming!"],
  respawn: ["Get back up! Champions drip dry!", "Again! With MORE!", "Round two! Louder this time!", "Up, up, up! The crowd's still here!", "Fell down! So what? I fell off a podium!"],
  bigair: ["You just got frequent flyer miles!", ["Holy shit, that was HIGH!", "Holy smokes, that was HIGH!"], "Hang time, baby! HANG TIME!", "Say hi to the satellites!", "That's higher than my mullet in eighty-seven!", "I lost you behind a cloud!", ["Get the hell up there! YES!", "Get right on up there! YES!"], "Gravity called! You hung up!"],
  perfect: ["PERFECT! Frame it!", "Smooth as a power ballad!", "Ten! Ten! Ten! And a TEN!", ["That was damn GORGEOUS!", "That was plain GORGEOUS!"], "Butter! Pure, glorious butter!", "Stick it! You STUCK it!", "I just got goosebumps in my racing tights!"],
  combo: ["Don't stop! Don't you DARE stop!", "It just keeps going! Guitar solo!", ["Holy hell, keep it rolling!", "Holy cow, keep it rolling!"], "More! More! MORE!", "That's a mixtape, baby!", "You're on FIRE! Stay near the water!", "Somebody call the scoreboard! It's sweating!"],
  signature: ["THAT'S the poster! That's the POSTER!", "I invented hype and I'm speechless!", ["What the hell was THAT? Do it again!", "What on earth was THAT? Do it again!"], "Freeze frame! Roll credits!", "Air guitar for that one! Wow!", "That move needs its own theme song!"],
  nearmiss: ["WOO! I felt that breeze!", ["Damn, that was close! Love it!", "Wow, that was close! Love it!"], "You just high-fived disaster!", "Close shave! Free haircut!", "My mustache just clenched!", "Dancing with danger! And leading!", ["You reckless, glorious badass!", "You reckless, glorious rock star!"]],
  hazard: ["Heads up! Big and pointy!", "Incoming! Look alive, superstar!", "Trouble ahead! Dodge it with style!", "Move it, move it, MOVE it!", "Obstacle! Make it jealous!"],
  hazardL: ["On your LEFT!", "Left side! Watch it!"],
  hazardR: ["On your RIGHT!", "Right side! Look out!"],
  rail: ["Grind it like a guitar neck!", "Slide, baby, SLIDE!", "Ooh, listen to that rail sing!", "That's metal! Even when it's wood!", ["Ride that damn thing home!", "Ride that thing all the way home!"]],
  sketchy: ["Messy! But so were the eighties!", "You landed! Technically! I'll take it!", ["That was a hot damn mess!", "That was one hot mess!"], "Sell it! Smile and SELL it!", "Style points: pending!", "That landing needs a stunt double!"],
  saved: ["What a SAVE! Are you kidding me?", ["No way! No damn way!", "No way! No possible way!"], "Unfallable! Is that a word? It is now!", "That's a comeback tour, baby!", "Down? You? Not today!"],
  'fall:solid': ["You were supposed to go AROUND it!", ["Oh, shit! Big finish, though!", "Oh, snap! Big finish, though!"], "Bold choice! Wrong choice, but BOLD!", "That thing did NOT buy a ticket!", "Crashed the party! Literally!", "Ooh! That's going on the blooper reel!", ["You hit the hell out of that!", "You hit the heck out of that!"], "It came out of nowhere! For an hour!", "Rock and roll! Mostly rock!", "Boom! Cut to commercial!"],
  'fall:landing': ["Splash zone! Population: you!", "Great song! Terrible last note!", ["You ate a whole lake! Damn!", "You ate a whole lake! Wow!"], "The jump was gold! The landing was soup!", "Belly flop! Nobody asked, everybody loved it!", "That's not a landing, that's an arrival!", "Ouch! My perm felt that!", "The water said no! Ask it again!", ["Ass over teakettle! Classic!", "Head over teakettle! Classic!"]],
  'fall:wobble': ["You wobbled like a waterbed!", "Lost the beat! Find it again!", "Taken out by a ripple! Rude!"],
  'fall:signature': ["So close! It was almost legendary!", "Huge move! Tiny problem: the end!"],
  'fall:rail': ["The rail had a second verse! You left!", "Slid off early! Encore, please!"],
  record: ["NEW RECORD! Somebody cue the fireworks!", ["You magnificent badass! New best!", "You magnificent maniac! New best!"], "That's a personal best! Pop the soda!", "History! You just made HISTORY!"],
  goal: ["Goal! Cross it off with a flamethrower!", "Nailed it! What's next, superstar?"],
  secret: ["Ooh! Backstage pass!", "You found the VIP section!", "Secret spot! I am SO jealous!"],
  show: ["Look at that! Best stage in the world!", "Now THAT is a special effect!"],
  monster: ["Did the lake just BLINK?", "Something huge is down there! It's a fan!", ["That shadow is big as hell!", "That shadow is big as a bus!"], "Don't panic! I'm panicking for both of us!", "Okay, who invited THAT?"],
  monsterfight: ["It's huge! It's horrible! RIDE IT!", ["Holy shit! Headliner's here!", "Holy moly! Headliner's here!"], "This is the greatest day of my LIFE!"],
  rareevent: ["Are you SEEING this? Tell me you see this!", "And I didn't bring a camera! NO!", "The universe just did a guitar solo!"],
  'map:pine': ["Pine Hollow! Fresh air and fresh tricks!"], 'map:coral': ["Coral Cay! Water like a swimming pool!"], 'map:redrock': ["Redrock! Yell something! It yells back!"],
  'map:neon': ["Neon Harbor! Finally, my kind of lighting!"], 'map:glacier': ["Glacier Fjord! Cool as ice! Because ice!"], 'map:sunken': ["Sunken City! Best pool party ever!"], 'map:storm': [["Storm Front! Let's raise some hell!", "Storm Front! Let's raise some thunder!"]],
  rain: ["Rain? That's just free hair gel!", "My mustache was built for this!"], snow: ["It's snowing! Nature's confetti!"], fog: ["Fog machine! They got a FOG machine!", "Can't see! Don't care! Go faster!"], wind: ["Wind in the hair! That's a music video!"], squall: [["This storm can kiss my ass!", "This storm could kiss my trophy!"], "Waves like a drum solo! Hang on!"],
  night: ["Night ride! Now we're talking!", "The world sleeps! We DON'T!", "Moonlight's the best spotlight, baby!"], golden: ["Golden hour! You look like an album cover!"],
  idle: ["Hey! The crowd's checking their watches!", "Give me something! Anything! A hop!", "I've seen flashier luggage!", "Is this the ballad? Speed it up!", "Do a trick, or I start flexing!", ["Come on, show me some damn FIRE!", "Come on, show me some real FIRE!"], "I won nine trophies standing on ONE leg!", "Wakey wakey, wake rider!"],
  power: ["Power up! Crank it to eleven!", "Ooh, grab it! It glows!"], shield: ["Bubble saved you! Kiss that bubble!"], smash: ["The shark ate it! Best show EVER!"],
};

const nigel: Record<LineTag, RawLine[]> = {
  start: ["Do try to remain attached.", "Cast off. Dignity optional.", "Full ahead. Mind the scenery.", "I once commanded a fleet. And now, this.", ["Once more unto the bloody breach.", "Once more unto the breach."], "Chin up. Knees bent. Will signed.", "Engage the engine. And, ideally, your brain."],
  respawn: ["Risen again. How tiresome for the lake.", "Welcome back aboard. In spirit.", "Second attempt. History is forgiving.", "We shall not speak of it.", "Up we get. The fish are staring."],
  bigair: ["Good heavens. We've been abandoned.", "Rather high. One might say excessive.", ["Bloody hell. Do send a postcard.", "Good grief. Do send a postcard."], "I believe that is restricted airspace.", "We've lost naval contact. Inform the air force.", "One hopes you packed a lunch.", "Marvellous. Now, the difficult half.", "Isaac Newton is furious."],
  perfect: ["Acceptable. Tell no one I said so.", "Quite exquisite. I nearly blinked.", "I shall permit one small nod.", ["Damned elegant, that.", "Terribly elegant, that."], "The royal swans land worse.", "Immaculate. I am almost moved.", "Splendid. My moustache applauds."],
  combo: ["Still going. Somebody fetch a chair.", "This is becoming a symphony.", ["Still at it. Bloody relentless.", "Still at it. Utterly relentless."], "I've sat through shorter operas.", "It goes on. Like my aunt's letters.", "Do leave some for the enemy.", "I may require a second medal."],
  signature: ["I have no idea. Bravo.", "That is not in any manual I burned.", ["What the devil was that? Damned good.", "What the devil was that? Jolly good."], "Scandalous. Do it again.", "I shall have that embroidered.", "Somewhere, a brass band just fainted."],
  nearmiss: ["A trifle close.", ["That was arse-clenchingly near.", "That was teeth-clenchingly near."], "One could have slipped a letter between you.", "I aged. I didn't think I had any left.", "Do stop flirting with the furniture.", "Missed. By the thickness of a biscuit.", ["Bugger me, that was tight.", "Upon my word, that was tight."]],
  hazard: ["Obstruction ahead. I advise tact.", "Hazard. Kindly don't.", "There's an object. Do be elsewhere.", "Evasive action, if it's no trouble.", "Something solid approaches. Without apology."],
  hazardL: ["To port. Your left, dear thing.", "Hazard, left. Do veer."],
  hazardR: ["To starboard. Your right.", "Hazard, right. Do veer."],
  rail: ["Ah. The scenic banister.", "I was caned for doing that indoors.", "Mother's staircase never recovered from that.", "Polished it nicely. Thank you.", ["Smooth as a buttered bloody banister.", "Smooth as a buttered teapot."]],
  sketchy: ["Technically, a landing.", "I've seen shipwrecks with more poise.", ["Bloody awful. Carry on.", "Simply awful. Carry on."], "We'll describe that one as brave.", "Less swan. More falling wardrobe.", "The judges have asked to leave."],
  saved: ["Death was briefly considered.", "Recovered. How very stubborn.", ["Damn me, you're still upright.", "Dear me, you're still upright."], "I had already begun the eulogy.", "A miracle. A sloppy one."],
  'fall:solid': ["You appear to have found it.", "It had right of way.", ["You rammed the bloody thing.", "You rammed the poor thing."], "Bold. I'd have chosen water.", "The object is unharmed. You'll be relieved.", "I did mention it. With my eyebrows.", "A direct hit. Wrong war, though.", ["Well, that's buggered the paintwork.", "Well, that's ruined the paintwork."], "Reminds me of my third ship.", "Naval history is full of that noise."],
  'fall:landing': ["The sea wins on points.", "Gravity sends its regards.", ["Arse first. An unorthodox approach.", "Backwards. An unorthodox approach."], "A minor setback. Vertically speaking.", "Launched like a gull. Landed like a wardrobe.", "The ending wants a rewrite.", "Magnificent. Until it wasn't.", "I've seen anchors enter more gracefully.", ["Oh, bloody marvellous.", "Oh, simply marvellous."]],
  'fall:wobble': ["Defeated by standing.", "The ripple sends its compliments.", "Toppled. Like a badly run empire."],
  'fall:signature': ["Ambition: ten. Conclusion: damp.", "A masterpiece, tragically unfinished."],
  'fall:rail': ["The banister has rejected you.", "One slips off. One pretends otherwise."],
  record: ["A new record. I shall open the good sherry.", ["Your best yet, damn it all. Well done.", "Your best yet, hang it all. Well done."], "Unprecedented. Somebody wake the admiralty.", "Record broken. Do sweep up the pieces."],
  goal: ["Mission accomplished. Medals are in the biscuit tin.", "Objective secured. Tea."],
  secret: ["Uncharted. I claim it for my garden.", "How did the navy miss this?", "A secret cove. Smugglers had taste."],
  show: ["Observe. Nature is showing off.", "Rather grand. I've seen grander. Once."],
  monster: ["There's a shape below. We're not introduced.", "Sonar is weeping.", ["That is no bloody submarine.", "That is no friendly submarine."], "Ignore the enormous shadow. I am.", "Something stirs. It isn't my tea."],
  monsterfight: ["Ah. We've met. Nineteen seventy-four.", ["Bugger. It remembers me.", "Blast. It remembers me."], "I should like to go slightly faster."],
  rareevent: ["Well. That's not in the almanac.", "I saw nothing. Put that in the log.", "Curious. I shall need a larger diary."],
  'map:pine': ["Pine Hollow. Peaceful. We'll fix that."], 'map:coral': ["Coral Cay. One could almost retire twice."], 'map:redrock': ["Redrock. Narrow. Like my brother's mind."],
  'map:neon': ["Neon Harbour. So many lamps. So little taste."], 'map:glacier': ["Glacier Fjord. The ice for my gin."], 'map:sunken': ["A sunken city. Not my doing. This time."], 'map:storm': [["A spot of weather. Bloody lots of spots.", "A spot of weather. Ever so many spots."]],
  rain: ["A light drizzle. We called that summer.", "Rain. How homely."], snow: ["Snow. Keep a stiff upper everything."], fog: ["Visibility nil. Confidence unchanged.", "I'm navigating by reputation."], wind: ["Sand in the sherry. This means war."], squall: [["The sea is being an absolute bastard.", "The sea is being an absolute beast."], "Slightly choppy. Tie down the piano."],
  night: ["Darkness. The navy's favourite wallpaper.", "Night falls. Do try not to.", "Lamps lit. Standards maintained."], golden: ["What a sunset. Pity about the noise."],
  idle: ["Do let me know when it begins.", "Thrilling. I've started a crossword.", "Are you being towed, or delivered?", "I've known livelier barnacles.", ["Do something, or bugger off home.", "Do something, or toddle off home."], "The crowd is restless. The crowd is me.", "A trick, perhaps? One needn't rush.", "Seven letters, nothing happening. Ah. Boredom."],
  power: ["Ah. Contraband. Excellent.", "Glowing objects. Always pocket them."], shield: ["Saved by a bubble. How modern."], smash: ["The shark has dined. No survivors."],
};

export const DRIVERS: Record<DriverId, DriverDef> = {
  earl: { name: 'Earl', title: 'Fisherman, mostly retired', lines: earl },
  randy: { name: 'Randy', title: 'Ski champion, 1984 to 1989. Still talks about it', lines: randy },
  nigel: { name: 'Nigel', title: 'Admiral, retired, reluctantly', lines: nigel },
};
/** part: which pack holds the recording: '' for lines everyone hears, or a number for one of the wild packs. */
export interface Line { id: string; driver: DriverId; tag: LineTag; text: string; clean: string | null; part?: number }
/** Flat list. The clean twin of a line has the id plus "c". */
export const LINES: readonly Line[] = (Object.keys(DRIVERS) as DriverId[]).flatMap((driver) =>
  (Object.entries(DRIVERS[driver].lines) as [LineTag, RawLine[]][]).flatMap(([tag, list]) =>
    list.map((l, i) => ({ id: `${driver}-${tag.replace(':', '_')}-${i + 1}`, driver, tag, text: typeof l === 'string' ? l : l[0], clean: typeof l === 'string' ? null : l[1] }))));
