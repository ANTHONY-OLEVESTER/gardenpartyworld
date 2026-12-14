// Garden Party World — recreation engine (vanilla JS, DOM layers)
// Evidence-based systems: orbs, 200-cap inventory, seed growing with documented
// rare odds, Pepe quest (the owl, in every room he was photographed in), Mole quests, safe-chat phrases, day/night.
const $ = id => document.getElementById(id);
const state = {
  screen: "menu", room: null, char: "boy_idle.png", safeServer: false, sound: true, timeMode: "auto", seasonMode: "auto",
  orbs: 250, inv: [], // {id,name,kind}
  pepeFound: new Set(), conkerWins: 0, quizDone: new Set(), wearing: null, hat: null,
  garden: {plants:[], locked:false}, // plants: {id, seed, item, x, y, stage 0-3, growAt}
  pet: null, stone: null, stoneNext: 0, conkerAt: 0, dug: {}, look: {}, name: null, flyOn: false, home: [],
  x: 50, y: 88, tx: 50, ty: 88, facing: 1
};
// Seeds, as on Alf's shelf: cat = the shop section; grow = whole grow time (three waterings, one per stage);
// img = the seed's picture from the original shop panel (hue = a tint for the ones the video didn't show);
// look = how the plant grows: "head" (opens into a flower holding a dummy head that wears the item, like the Hat Plant),
// "deco:<kind>" (decorative: grows into a garden plant that stays), otherwise a leafy plant carrying its item.
const S=1000, M=60000;
const ITEMS = {
  hat_seed:    {name:"Hat Seed", kind:"seed", cat:"Costume", price:250, grow:3*M, img:"cost6", look:"head", yields:["wizard_hat","top_hat","party_hat","fez","cowboy_hat"],
                say:"A Hat Seed! This could grow any kind of hat. You never know which one you'll get!"},
  bee_seed:    {name:"Bee Seed", kind:"seed", cat:"Costume", price:500, grow:10*M, img:"cost1", look:"head", yields:["bee_costume"],
                say:"The Bee Seed! Grow it and wear the costume, and you can fly. Bzzz!"},
  bear_seed:   {name:"Bear Seed", kind:"seed", cat:"Costume", price:250, grow:5*M, img:"cost3", look:"head", yields:["bear_costume"],
                say:"A Bear Seed. It grows a big fluffy bear suit. Very cosy in winter!"},
  duck_seed:   {name:"Duck Seed", kind:"seed", cat:"Costume", price:300, grow:5*M, img:"cost1", hue:-18, look:"head", yields:["duck_costume"],
                say:"A Duck Seed! Wear the Duck Costume and you can swim out on the water and go fishing. Quack!"},
  space_seed:  {name:"Space Seed", kind:"seed", cat:"Costume", price:400, grow:8*M, img:"cost5", hue:190, look:"head", yields:["space_suit"],
                say:"A Space Seed. It grows a Space Suit, and nobody boards the rocket at the Launch Pad without one!"},
  // the other avatar packages the original client had (resources/avatars/*Package.swf): lion, goldenlion, squirrel,
  // blacksquirrel, polarbear, devil, frank, santa, bee2, boat, invisible. Drawn here; the originals are lost.
  lion_seed:   {name:"Lion Seed", kind:"seed", cat:"Costume", price:350, grow:6*M, img:"cost6", hue:25, look:"head", yields:["lion_costume","lion_costume","lion_costume","goldenlion_costume"],
                say:"A Lion Seed. Roar! Once in a while it grows a rare Golden Lion!"},
  squirrel_seed:{name:"Squirrel Seed", kind:"seed", cat:"Costume", price:300, grow:5*M, img:"cost3", hue:-25, look:"head", yields:["squirrel_costume","squirrel_costume","squirrel_costume","blacksquirrel_costume"],
                say:"A Squirrel Seed. Bushy tail included! Sometimes it's a rare Black Squirrel."},
  polar_seed:  {name:"Polar Bear Seed", kind:"seed", cat:"Costume", price:400, grow:6*M, img:"cost3", hue:180, look:"head", yields:["polarbear_costume"],
                say:"A Polar Bear Seed. A snowy white bear suit!"},
  devil_seed:  {name:"Devil Seed", kind:"seed", cat:"Costume", price:300, grow:5*M, img:"cost1", hue:-60, look:"head", yields:["devil_costume"],
                say:"A Devil Seed. Horns and a pointy tail, for spooky days!"},
  frank_seed:  {name:"Franky Seed", kind:"seed", cat:"Costume", price:300, grow:5*M, img:"cost5", hue:80, look:"head", yields:["frank_costume"],
                say:"A Franky Seed. Dress up like Franky! Grrr..."},
  santa_seed:  {name:"Santa Seed", kind:"seed", cat:"Costume", price:350, grow:6*M, img:"cost7", hue:-40, look:"head", yields:["santa_costume"],
                say:"A Santa Seed. Ho ho ho! Beard and all."},
  bumble_seed: {name:"Bumble Bee Seed", kind:"seed", cat:"Costume", price:600, grow:10*M, img:"cost1", hue:-30, look:"head", yields:["bumblebee_costume"],
                say:"A Bumble Bee Seed! A big fuzzy bee suit. It flies, just like the Bee Costume!"},
  boat_seed:   {name:"Boat Seed", kind:"seed", cat:"Costume", price:350, grow:6*M, img:"cost5", hue:-120, look:"head", yields:["boat_costume"],
                say:"A Boat Seed. Grows a little rowing boat you wear! Sail out on the water and go fishing."},
  invisible_seed:{name:"Invisible Seed", kind:"seed", cat:"Costume", price:800, grow:12*M, img:"cost0", hue:150, look:"head", yields:["invisible_cloak"],
                say:"An Invisible Seed?! I've never actually seen one. Ha ha!"},
  party_seed:  {name:"Party Hat Seed", kind:"seed", cat:"Costume", price:100, grow:30*S, img:"cost7", look:"head", yields:["party_hat"],
                say:"A Party Hat Seed. The quickest grower in my shop: ready in half a minute!"},
  straw_seed:  {name:"Straw Hat Seed", kind:"seed", cat:"Costume", price:150, grow:1*M, img:"cost4", look:"head", yields:["straw_hat"],
                say:"A Straw Hat Seed, for sunny days in the garden."},
  cowboy_seed: {name:"Cowboy Hat Seed", kind:"seed", cat:"Costume", price:200, grow:2*M, img:"cost8", look:"head", yields:["cowboy_hat"],
                say:"Yee-haw! A Cowboy Hat Seed."},
  safari_seed: {name:"Explorer Seed", kind:"seed", cat:"Costume", price:300, grow:4*M, img:"cost2", look:"head", yields:["safari_hat"],
                say:"An Explorer Seed. It grows a helmet for exploring the caves!"},
  knight_seed: {name:"Knight Seed", kind:"seed", cat:"Costume", price:600, grow:12*M, img:"cost5", look:"head", yields:["knight_helmet"],
                say:"A Knight Seed. It grows a shiny helmet fit for a hero."},
  crown_seed:  {name:"Crown Seed", kind:"seed", cat:"Costume", price:800, grow:20*M, img:"cost0", look:"head", yields:["crown"],
                say:"The Crown Seed! It takes a long time, but it grows a real golden crown."},
  poppy_seed:  {name:"Poppy Seed", kind:"seed", cat:"Decorative", price:80, grow:30*S, img:"deco3", look:"deco:poppy", say:"Poppy Seeds grow a bush of red flowers. Quick and pretty!"},
  star_seed:   {name:"Star Flower Seed", kind:"seed", cat:"Decorative", price:120, grow:90*S, img:"deco4", look:"deco:stars", say:"Star Flowers! Everybody's garden has a few of these."},
  sun_seed:    {name:"Sun Plant Seed", kind:"seed", cat:"Decorative", price:100, grow:1*M, img:"deco1", look:"deco:sun", say:"A Sun Plant: a big spiky yellow plant."},
  eye_seed:    {name:"Eyeball Mushroom Seed", kind:"seed", cat:"Decorative", price:150, grow:2*M, img:"deco2", look:"deco:eye", say:"Ooh, an Eyeball Mushroom. It keeps an eye on your garden!"},
  bloom_seed:  {name:"Purple Bloom Seed", kind:"seed", cat:"Decorative", price:200, grow:5*M, img:"deco5", look:"deco:bloom", say:"The Purple Bloom grows one great big flower."},
  pond_seed:   {name:"Pond Seed", kind:"seed", cat:"Decorative", price:600, grow:30*M, img:"deco6", look:"deco:pond", say:"A Pond Seed! It takes a whole half hour, but then you have your own pond."},
  chairs_seed: {name:"Chairs Seed", kind:"seed", cat:"Furniture", price:300, grow:6*M, img:"cost8", hue:-25, yields:["chair","chair","table"], say:"Every home needs some Chairs, what else would you sit on?!"},
  lamps_seed:  {name:"Lamps Seed", kind:"seed", cat:"Furniture", price:150, grow:2*M, img:"cost7", hue:120, yields:["blue_lavalamp","green_lavalamp","yellow_lamp"], say:"Lamps Seeds! Brighten up your house."},
  tables_seed: {name:"Tables Seed", kind:"seed", cat:"Furniture", price:200, grow:3*M, img:"cost4", hue:-30, yields:["fruit_table","cardboard_box"], say:"Tables for everyone!"},
  comfy_seed:  {name:"Comfy Seed", kind:"seed", cat:"Furniture", price:350, grow:6*M, img:"cost3", hue:-60, yields:["pink_sofa","pink_chair","orange_sofa","black_sofa"], say:"A Comfy Seed grows sofas and armchairs. Time for a sit down!"},
  beanbag_seed:{name:"Beanbag Seed", kind:"seed", cat:"Furniture", price:200, grow:3*M, img:"cost0", hue:200, yields:["blue_beanbag","orange_beanbag","yellow_beanbag"], say:"Beanbags! Squishy."},
  kitchen_seed:{name:"Kitchen Seed", kind:"seed", cat:"Furniture", price:300, grow:5*M, img:"cost5", hue:30, yields:["black_stove","fridge","blender","kettle","coffee_machine","milk_bottle"], say:"A Kitchen Seed. Who's cooking?"},
  rugs_seed:   {name:"Rugs Seed", kind:"seed", cat:"Furniture", price:150, grow:2*M, img:"cost2", hue:-90, yields:["zebra_rug","spiral_rug"], say:"Rugs Seeds, for a cosy floor."},
  big_seed:    {name:"Big Things Seed", kind:"seed", cat:"Furniture", price:300, grow:5*M, img:"cost6", hue:150, yields:["jukebox","gold_egg","spotty_egg","mushroom","yellow_flowers","tulip_pot","bird_stand"], say:"This magical seed could grow anything!"},
  gadget_seed: {name:"Gadget Seed", kind:"seed", cat:"Furniture", price:400, grow:8*M, img:"cost1", hue:170, yields:["computer","computer_desk"], say:"A Gadget Seed grows computers. Beep boop!"},
  chest_seed:  {name:"Chest Seed", kind:"seed", cat:"Furniture", price:200, grow:3*M, img:"cost8", hue:10, yields:["round_chest","small_chest","treasure_chest"], say:"Chest Seeds: somewhere to keep your treasure."},
  fruit_seed:  {name:"Fruit Seed", kind:"seed", cat:"Food", price:100, grow:1*M, img:"cost7", hue:40, yields:["apple_tree","fruit_basket"], say:"Fruit Seeds grow tasty fruit."},
  cookie_seed: {name:"Cookie Seed", kind:"seed", cat:"Food", price:120, grow:90*S, img:"cost4", hue:-15, yields:["cookie_jar","cookies"], say:"Cookie Seeds! My favourite."},
  coffee_seed: {name:"Coffee Seed", kind:"seed", cat:"Food", price:150, grow:2*M, img:"cost3", hue:15, yields:["coffee_machine","coffee_cup"], say:"Coffee Seeds, for a morning pick-me-up."},
  tea_seed:    {name:"Tea Seed", kind:"seed", cat:"Food", price:150, grow:2*M, img:"cost0", hue:70, yields:["kettle","tea_cup"], say:"Tea Seeds. Lovely with a biscuit."},
  pet_seed:    {name:"Pet Seed", kind:"seed", cat:"Pets", price:500, grow:15*M, img:"cost2", hue:190, yields:["pet_cat","pet_dog","pet_squirrel"],
                rare:[["pet_goldenlion",25],["pet_polarbear",50],["pet_blacksquirrel",75]], say:"A Pet Seed! It grows a pet. And now and then a very rare one!"},
  flower_seed: {name:"Flower Seed", kind:"seed", cat:"Decorative", grow:1*M, img:"deco3", hue:-40, look:"deco:poppy"},
  wizard_hat:{name:"Wizard Hat",kind:"costume",hat:true}, top_hat:{name:"Top Hat",kind:"costume",hat:true}, party_hat:{name:"Party Hat",kind:"costume",hat:true},
  fez:{name:"Fez",kind:"costume",hat:true}, cowboy_hat:{name:"Cowboy Hat",kind:"costume",hat:true}, straw_hat:{name:"Straw Hat",kind:"costume",hat:true},
  safari_hat:{name:"Explorer Helmet",kind:"costume",hat:true}, knight_helmet:{name:"Knight Helmet",kind:"costume",hat:true}, crown:{name:"Crown",kind:"costume",hat:true},
  trilby_hat:{name:"Trilby Hat",kind:"costume",hat:true}, admiral_hat:{name:"Admiral Hat",kind:"costume",hat:true}, cake_hat:{name:"Cake Hat",kind:"costume",hat:true}, santa_hat:{name:"Santa Hat",kind:"costume",hat:true},
  broomstick:{name:"Broomstick",kind:"costume",desc:"Franky's Halloween prize. Wear it and click the broom button to fly in any outdoor place!"},
  dragon_costume:{name:"Dragon Costume",kind:"costume",desc:"A Mole quest reward. Rawr!"}, fish_costume:{name:"Fish Costume",kind:"costume",desc:"A Mole quest reward, for the King Fisher."},
  petal_dress:{name:"Petal Dress",kind:"costume",desc:"Mole's prize for finishing ALL his quests."},
  bear_costume:{name:"Bear Costume",kind:"costume",desc:"A big fluffy bear suit. Wear it and you're a bear!"},
  black_stove:{name:"Stove",kind:"furniture",furni:true}, blender:{name:"Blender",kind:"furniture",furni:true}, blue_beanbag:{name:"Blue Beanbag",kind:"furniture",furni:true}, blue_lavalamp:{name:"Blue Lava Lamp",kind:"furniture",furni:true}, cardboard_box:{name:"Cardboard Box",kind:"furniture",furni:true}, coffee_machine:{name:"Coffee Maker",kind:"furniture",furni:true}, computer:{name:"Computer",kind:"furniture",furni:true}, computer_desk:{name:"Computer Desk",kind:"furniture",furni:true}, fruit_table:{name:"Fruit Table",kind:"furniture",furni:true}, gold_egg:{name:"Golden Egg",kind:"furniture",furni:true}, green_lavalamp:{name:"Green Lava Lamp",kind:"furniture",furni:true}, jukebox:{name:"Jukebox",kind:"furniture",furni:true}, kettle:{name:"Kettle",kind:"furniture",furni:true}, mushroom:{name:"Mushroom Stool",kind:"furniture",furni:true}, orange_beanbag:{name:"Orange Beanbag",kind:"furniture",furni:true}, orange_sofa:{name:"Orange Sofa",kind:"furniture",furni:true}, pink_chair:{name:"Pink Armchair",kind:"furniture",furni:true}, pink_sofa:{name:"Pink Sofa",kind:"furniture",furni:true}, round_chest:{name:"Wooden Trunk",kind:"furniture",furni:true}, small_chest:{name:"Small Chest",kind:"furniture",furni:true}, spiral_rug:{name:"Spiral Rug",kind:"furniture",furni:true,flat:true}, treasure_chest:{name:"Treasure Chest",kind:"furniture",furni:true}, yellow_beanbag:{name:"Yellow Beanbag",kind:"furniture",furni:true}, yellow_flowers:{name:"Yellow Flowers",kind:"furniture",furni:true}, zebra_rug:{name:"Zebra Rug",kind:"furniture",furni:true,flat:true},
  fridge:{name:"Fridge",kind:"furniture",furni:true}, black_sofa:{name:"Black Leather Sofa",kind:"furniture",furni:true}, spotty_egg:{name:"Spotty Egg",kind:"furniture",furni:true},
  milk_bottle:{name:"Milk Bottle",kind:"furniture",furni:true}, tulip_pot:{name:"Tulip Pot",kind:"furniture",furni:true}, yellow_lamp:{name:"Tiger Lamp",kind:"furniture",furni:true}, bird_stand:{name:"Bird Stand",kind:"furniture",furni:true},
  chair:{name:"Chair",kind:"furniture",furni:true}, table:{name:"Table",kind:"furniture",furni:true},
  flower_red:{name:"Red Flower",kind:"plant"}, flower_blue:{name:"Blue Flower",kind:"plant"}, flower_star:{name:"Glitter Star Flower",kind:"plant"},
  apple_tree:{name:"Apple Tree",kind:"plant"}, fruit_basket:{name:"Fruit Basket",kind:"food"},
  cookie_jar:{name:"Cookie Jar",kind:"food"}, cookies:{name:"Cookies",kind:"food"},
  coffee_cup:{name:"Cup of Coffee",kind:"food"}, apple_pie:{name:"Apple Pie",kind:"food"}, smoothie:{name:"Fruit Smoothie",kind:"food"},
  tea_machine:{name:"Tea Machine",kind:"machine"}, tea_cup:{name:"Cup of Tea",kind:"food"},
  pet_cat:{name:"Cat Pet",kind:"pet"}, pet_dog:{name:"Dog Pet",kind:"pet"}, pet_squirrel:{name:"Squirrel Pet",kind:"pet"},
  pet_goldenlion:{name:"Golden Lion Pet (RARE)",kind:"pet"}, pet_polarbear:{name:"Polar Bear Pet (RARE)",kind:"pet"},
  pet_blacksquirrel:{name:"Black Squirrel Pet (RARE)",kind:"pet"},
  tomato:{name:"Tomato",kind:"collectable",desc:"Picked in the Tomato Cave. Every tomato is worth 5 orbs."},
  golden_tomato:{name:"Golden Tomato",kind:"collectable",desc:"A rare Golden Tomato! Worth 20 orbs."},
  bee_costume:{name:"Bee Costume",kind:"costume",desc:"Wear it to fly! In Timber Town, Buzz Market, Lazy Lagoon, Jigsaw Cavern and Moonlit Falls, click the bee button to take off. Bees can also get into BusyBeez."},
  duck_costume:{name:"Duck Costume",kind:"costume",desc:"Wear it to swim! Ducks can paddle out on the water in Lazy Lagoon and Jungle Falls, and go fishing."},
  lion_costume:{name:"Lion Costume",kind:"costume",desc:"A lion suit with a big mane and a tufted tail. Roar!"},
  goldenlion_costume:{name:"Golden Lion Costume (RARE)",kind:"costume",desc:"A rare, shining golden lion suit."},
  squirrel_costume:{name:"Squirrel Costume",kind:"costume",desc:"A squirrel suit with a great bushy tail."},
  blacksquirrel_costume:{name:"Black Squirrel Costume (RARE)",kind:"costume",desc:"A rare black squirrel suit."},
  polarbear_costume:{name:"Polar Bear Costume",kind:"costume",desc:"A snowy white bear suit. Wear it and you're a polar bear!"},
  devil_costume:{name:"Devil Costume",kind:"costume",desc:"Little horns and a pointy tail."},
  frank_costume:{name:"Franky Costume",kind:"costume",desc:"Dress up as Franky: flat head, bolts and all."},
  santa_costume:{name:"Santa Costume",kind:"costume",desc:"Ho ho ho! A Santa suit with a hat and a big white beard."},
  bumblebee_costume:{name:"Bumble Bee Costume",kind:"costume",desc:"A fuzzy bumble bee suit. Wear it to fly, just like the Bee Costume."},
  boat_costume:{name:"Boat",kind:"costume",desc:"A little rowing boat you wear. Sail out on the water and go fishing, like a duck!"},
  invisible_cloak:{name:"Invisible Cloak",kind:"costume",desc:"Wear it and you can hardly be seen!"},
  space_suit:{name:"Space Suit",kind:"costume",desc:"Wear it to board the rocket at the Launch Pad and blast off to Moonbase Alfalfa."},
  chest_key:{name:"Chest Key",kind:"collectable",desc:"Opens a treasure chest: the lost one in the Cave, or the one in the Corridor."},
  conker:{name:"Conker",kind:"collectable",desc:"A shiny conker. Take it to the Conkers stand at Tree Top to play (it breaks if you lose)!"}
};
const ICON = {lion_seed:"🦁", lion_costume:"🦁", goldenlion_costume:"🦁", squirrel_seed:"🐿️", squirrel_costume:"🐿️", blacksquirrel_costume:"🐿️", polar_seed:"🐻‍❄️", polarbear_costume:"🐻‍❄️", devil_seed:"😈", devil_costume:"😈", frank_seed:"🧟", frank_costume:"🧟", santa_seed:"🎅", santa_costume:"🎅", bumble_seed:"🐝", bumblebee_costume:"🐝", boat_seed:"⛵", boat_costume:"⛵", invisible_seed:"👻", invisible_cloak:"👻", broomstick:"🧹", santa_hat:"🎅", apple_pie:"🥧", smoothie:"🥤", dragon_costume:"🐉", fish_costume:"🐟", petal_dress:"🌸", chairs_seed:"🪑", flower_seed:"🌸", fruit_seed:"🍎", cookie_seed:"🍪", coffee_seed:"☕", tea_seed:"🍵", pet_seed:"🐾",
  chair:"🪑", table:"🪵", flower_red:"🌹", flower_blue:"🪻", flower_star:"🌟", apple_tree:"🌳", fruit_basket:"🧺",
  cookie_jar:"🫙", cookies:"🍪", coffee_machine:"⚗️", coffee_cup:"☕", tea_machine:"🫖", tea_cup:"🍵",
  pet_cat:"🐱", pet_dog:"🐶", pet_squirrel:"🐿️", pet_goldenlion:"🦁", pet_polarbear:"🐻‍❄️", pet_blacksquirrel:"🐿️", bee_costume:"🐝", bee_seed:"🐝", duck_costume:"🦆", space_suit:"🧑‍🚀", chest_key:"🗝️", conker:"🌰"};
const KIND_DESC = {seed:"Plant it in your Garden and see what grows!", plant:"Something you grew in your Garden.",
  furniture:"Something you grew for your Garden or House.", food:"Tasty! Click Eat to enjoy it.", pet:"Your very own pet.",
  machine:"A machine for your House.", collectable:"", costume:"Something to wear."};
// the tomato plant: round fruit with a curly stem, leaves at its foot and roots (as in the Tomato Cave)
function tomatoSVG(gold){ const id="tg"+(gold?"g":"r")+Math.random().toString(36).slice(2,7),
  c = gold ? ["#fffbd0","#ffd21e","#c98a00","#7a5200"] : ["#ffa77a","#ee3a17","#bf1a0b","#6e0d05"];   // the original's orange-red
  return `<svg viewBox="0 0 60 80"><defs><radialGradient id="${id}" cx="38%" cy="34%" r="70%"><stop offset="0" stop-color="${c[0]}"/>
   <stop offset=".35" stop-color="${c[1]}"/><stop offset=".8" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></radialGradient></defs>
   <g stroke="#5a3514" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M30 68 Q22 73 13 78"/><path d="M30 68 Q26 74 22 80"/>
   <path d="M30 68 L30 80"/><path d="M30 68 Q35 74 39 80"/><path d="M30 68 Q38 73 47 78"/></g>
   <path d="M27 56h6l1 13h-8z" fill="#6b4220" stroke="#4a2c12" stroke-width="1.2"/>
   <path d="M30 19C39 12 55 16 55 35C55 52 43 59 30 59C17 59 5 52 5 35C5 16 21 12 30 19Z" fill="url(#${id})" stroke="${c[3]}" stroke-width=".8"/>
   <ellipse cx="22" cy="27" rx="8" ry="5.5" fill="#fff" opacity=".45" transform="rotate(-25 22 27)"/>
   <g fill="#2f7d27" stroke="#164c14" stroke-width="1"><path d="M30 61 Q10 60 6 41 Q18 50 30 56Z"/><path d="M30 61 Q50 60 54 41 Q42 50 30 56Z"/>
   <path d="M30 61 Q15 54 16 40 Q25 50 30 58Z"/><path d="M30 61 Q45 54 44 40 Q35 50 30 58Z"/></g>
   <path d="M31 15 Q33 6 40 5 Q47 5 46 11 Q45 15 41 13" fill="none" stroke="#3f9a2c" stroke-width="3" stroke-linecap="round"/>
   ${gold?'<g fill="#fff"><path class="spk" d="M48 22l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z"/><path class="spk s2" d="M14 40l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/></g>':""}</svg>`; }
const seedImg = id => { const it=ITEMS[id]; return `<img class="seedimg" src="assets/seeds/${it.img}.png" alt="" style="${it.hue?`filter:hue-rotate(${it.hue}deg) saturate(1.2)`:""}">`; };
// hats: drawn on the head of the avatar (and of the dummy on a grown Hat Plant)
const HAT_SVG = {
 santa_hat:`<svg viewBox="0 0 100 80"><path d="M16 60Q22 18 56 12q30-2 34 30l-10 2q-4-16-20-16-24 4-28 32z" fill="#d42a2a" stroke="#7a1010" stroke-width="2.5"/><circle cx="86" cy="46" r="8" fill="#fff" stroke="#ccc" stroke-width="2"/><rect x="10" y="54" width="62" height="14" rx="7" fill="#fff" stroke="#ccc" stroke-width="2"/></svg>`,
 trilby_hat:`<svg viewBox="0 0 100 80"><path d="M28 58q-2-34 22-36t22 36z" fill="#6b5a48" stroke="#33281c" stroke-width="2.5"/><path d="M38 26q12 8 24 0" fill="none" stroke="#33281c" stroke-width="2"/>
   <rect x="28" y="46" width="44" height="8" fill="#2a2018"/><path d="M8 60q42 14 84 0-6 8-42 8T8 60z" fill="#7d6a55" stroke="#33281c" stroke-width="2.5"/></svg>`,
 admiral_hat:`<svg viewBox="0 0 100 80"><path d="M4 60Q20 14 50 14t46 46q-46-12-92 0z" fill="#1c2a5e" stroke="#0b1230" stroke-width="2.5"/>
   <path d="M8 58q42-12 84 0" fill="none" stroke="#e8b923" stroke-width="4"/><circle cx="50" cy="36" r="9" fill="#e8b923" stroke="#8a6a00" stroke-width="2"/>
   <path d="M50 30v12M45 40q5 5 10 0" stroke="#1c2a5e" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`,
 cake_hat:`<svg viewBox="0 0 100 80"><rect x="18" y="40" width="64" height="28" rx="4" fill="#f7d6a8" stroke="#8a5a2a" stroke-width="2.5"/>
   <path d="M18 46q8 8 16 0t16 0 16 0 16 0v-8H18z" fill="#ff8fc0" stroke="#b03a70" stroke-width="2"/><g fill="#e33"><circle cx="30" cy="56" r="2.5"/><circle cx="50" cy="60" r="2.5"/><circle cx="70" cy="56" r="2.5"/></g>
   <g stroke-width="5" stroke-linecap="round"><path d="M34 38V22" stroke="#7ac0ff"/><path d="M50 38V18" stroke="#ffd21e"/><path d="M66 38V22" stroke="#7aeb7a"/></g>
   <g fill="#ffb020"><path d="M34 20q-4-5 0-10 4 5 0 10z"/><path d="M50 16q-4-5 0-10 4 5 0 10z"/><path d="M66 20q-4-5 0-10 4 5 0 10z"/></g></svg>`,
 wizard_hat:`<svg viewBox="0 0 100 80"><path d="M50 2 22 62h56z" fill="#2c3fa8" stroke="#141f5c" stroke-width="2.5" stroke-linejoin="round"/><path d="M50 2 40 50" stroke="#4d63d6" stroke-width="5" opacity=".6"/>
   <path d="M30 46h40l5 12H25z" fill="#d8262a" stroke="#7a1012" stroke-width="2"/><ellipse cx="50" cy="66" rx="46" ry="10" fill="#2c3fa8" stroke="#141f5c" stroke-width="2.5"/>
   <g fill="#ffe24a"><path d="M45 26l2 5 5 .5-4 3 1.5 5-4.5-3-4.5 3 1.5-5-4-3 5-.5z"/><circle cx="58" cy="36" r="2.2"/><circle cx="52" cy="14" r="1.6"/></g></svg>`,
 top_hat:`<svg viewBox="0 0 100 80"><rect x="28" y="6" width="44" height="56" rx="4" fill="#26221f" stroke="#000" stroke-width="2.5"/><rect x="28" y="44" width="44" height="10" fill="#c0222a"/>
   <ellipse cx="50" cy="66" rx="44" ry="9" fill="#26221f" stroke="#000" stroke-width="2.5"/><rect x="33" y="10" width="6" height="30" rx="3" fill="#fff" opacity=".14"/></svg>`,
 party_hat:`<svg viewBox="0 0 100 80"><path d="M50 8 26 70h48z" fill="#ff5fa2" stroke="#9a1f58" stroke-width="2.5" stroke-linejoin="round"/>
   <g fill="#ffe24a"><path d="M43 26h14l3 8H40z"/><path d="M36 44h28l3 8H33z"/><path d="M30 60h40l2 6H28z"/></g><circle cx="50" cy="8" r="7" fill="#6ee0ff" stroke="#1d7f9a" stroke-width="2"/></svg>`,
 fez:`<svg viewBox="0 0 100 80"><path d="M30 20h40l6 50H24z" fill="#c9182a" stroke="#6e0a12" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="50" cy="20" rx="20" ry="5" fill="#e0303f" stroke="#6e0a12" stroke-width="2"/>
   <path d="M50 18q10 2 14 26" fill="none" stroke="#111" stroke-width="2.5"/><path d="M60 40l4 14 5-12z" fill="#111"/></svg>`,
 cowboy_hat:`<svg viewBox="0 0 100 80"><path d="M30 56q-2-40 20-40t20 40z" fill="#8a5326" stroke="#4a2a10" stroke-width="2.5"/><path d="M50 16q-4 12 0 22" stroke="#4a2a10" stroke-width="2" fill="none"/>
   <rect x="30" y="46" width="40" height="7" fill="#3a2410"/><path d="M4 52q8 18 46 18t46-18q-8 6-46 6T4 52z" fill="#a5672f" stroke="#4a2a10" stroke-width="2.5"/></svg>`,
 straw_hat:`<svg viewBox="0 0 100 80"><path d="M30 58q0-34 20-34t20 34z" fill="#f2cf5c" stroke="#9a7420" stroke-width="2.5"/><rect x="30" y="48" width="40" height="8" fill="#e0402a"/>
   <ellipse cx="50" cy="62" rx="48" ry="12" fill="#f5d870" stroke="#9a7420" stroke-width="2.5"/><path d="M14 60q36 10 72 0M38 34q12-4 24 0" stroke="#c9a040" stroke-width="1.5" fill="none"/></svg>`,
 safari_hat:`<svg viewBox="0 0 100 80"><path d="M20 58q0-46 30-46t30 46z" fill="#d9c79a" stroke="#7a6a40" stroke-width="2.5"/><path d="M22 50h56" stroke="#6b4a24" stroke-width="6"/>
   <ellipse cx="50" cy="62" rx="44" ry="9" fill="#cdb984" stroke="#7a6a40" stroke-width="2.5"/><ellipse cx="40" cy="26" rx="10" ry="6" fill="#fff" opacity=".3"/></svg>`,
 knight_helmet:`<svg viewBox="0 0 100 80"><path d="M58 14q20-14 30 2-14-4-22 8z" fill="#d8262a" stroke="#7a1012" stroke-width="2"/><path d="M24 66q-2-50 26-50t26 50z" fill="#c9d0d8" stroke="#56606b" stroke-width="2.5"/>
   <path d="M50 16v50" stroke="#8a949e" stroke-width="3"/><ellipse cx="40" cy="32" rx="8" ry="12" fill="#fff" opacity=".4"/><rect x="22" y="60" width="56" height="9" rx="3" fill="#a9b2bc" stroke="#56606b" stroke-width="2"/></svg>`,
 crown:`<svg viewBox="0 0 100 80"><path d="M16 66 12 22l20 18 18-30 18 30 20-18-4 44z" fill="#ffd21e" stroke="#9a6a00" stroke-width="2.5" stroke-linejoin="round"/>
   <rect x="16" y="56" width="68" height="12" rx="2" fill="#f0b400" stroke="#9a6a00" stroke-width="2"/><circle cx="50" cy="62" r="4.5" fill="#d8262a"/><circle cx="32" cy="62" r="3.5" fill="#2c7be0"/><circle cx="68" cy="62" r="3.5" fill="#2ca84a"/>
   <g fill="#fff4b0"><circle cx="12" cy="22" r="3.5"/><circle cx="50" cy="10" r="3.5"/><circle cx="88" cy="22" r="3.5"/></g></svg>`};
function iconOf(id){ const it=ITEMS[id]||{};
  if(id==="tomato"||id==="golden_tomato") return tomatoSVG(id==="golden_tomato");
  if(it.kind==="seed"&&it.img) return seedImg(id);
  if(it.furni) return `<img class="furnico" src="assets/furni/${id}_0.png" alt="">`;
  if(it.hat) return `<span class="hatico">${HAT_SVG[id]}</span>`;
  if(id==="bear_costume") return `<img class="costico" src="assets/sprites/bear/front.png" alt="">`;
  if(id==="polarbear_costume") return `<img class="costico polar" src="assets/sprites/bear/front.png" alt="">`;
  if(it.kind==="seed") return `<span class="pkt">${ICON[id]||"🌱"}</span>`;
  return `<span class="emo${id==="pet_blacksquirrel"?" dark":""}">${ICON[id]||"❔"}</span>`; }
const SAFE_CHAT = ["Hello!","Hi everyone!","Want to be friends?","Let's have a party!","Great garden!","Follow me!","Thank you!","See you later!","I love Garden Party!","Where is Pepe?"];
const EMOTES = ["😀","😂","😍","😎","😮","😢","😡","😴","👋","❤️","⭐","🌸"];
const GAMES = {
  busybee: {title:"Busy Bee", swf:"../site-assets/games/GardenParty_-_BusyBee.swf", w:790, h:510},
  jet:     {title:"Jet Mission", swf:"../site-assets/games/JetPackGame_3_.swf", w:650, h:460}
};

const plateOf = R => R.img.split("/").pop().replace(".png","");
const PEPE_TOTAL = Object.values(ROOMS).filter(R=>[R,R.night,R.winter].some(v=>v&&v.img&&PEPE[plateOf(v)])).length;
// day/night (7pm-6am) and winter (Dec-Feb) pick the room's other plate when it has one; Settings can force either
function isNight(){ if(state.timeMode!=="auto") return state.timeMode==="night"; const h=new Date().getHours(); return h<6||h>=19; }
function isWinter(){ if(state.seasonMode!=="auto") return state.seasonMode==="winter"; const m=new Date().getMonth(); return m===11||m<=1; }
const variantOf = R => Object.assign({}, R, (isNight()&&R.night)||{}, (isWinter()&&R.winter)||{});
const PEPE_LINES = ["Hoo-hoo! You found me!","Hoo! Nice to see you!","Twit-twoo! Over here!","Hoo! Keep looking, I'm everywhere!"];

function save(){ localStorage.setItem("gpw_save", JSON.stringify({orbs:state.orbs, inv:state.inv, stall:state.stall||null,
  pepe:[...state.pepeFound], conkerWins:state.conkerWins, quiz:[...state.quizDone], wearing:state.wearing, hat:state.hat, look:state.look, name:state.name, home:state.home, homeLocked:state.homeLocked, garden:state.garden, pet:state.pet, stone:state.stone, stoneNext:state.stoneNext, stats:state.stats, moleDone:state.moleDone, moleTold:state.moleTold, track:state.track, disco:state.disco, discoBest:state.discoBest, kennels:state.kennels, petMood:state.petMood, moodT:state.moodT, kXP:state.kXP, ev:state.ev, eventMode:state.eventMode, music:state.music, noTips:state.noTips, trophies:state.trophies, petXP:state.petXP, petSurprise:state.petSurprise, conkerAt:state.conkerAt, dug:state.dug, char:state.char, sound:state.sound, timeMode:state.timeMode, seasonMode:state.seasonMode})); }
function load(){ try{ const s = JSON.parse(localStorage.getItem("gpw_save")); if(!s) return;
  state.orbs=s.orbs; state.inv=s.inv||[]; state.pepeFound=new Set(s.pepe||[]);
  if(s.stall&&s.stall.item) state.inv.push(s.stall.item); state.stall=null; state.stallSlot=null;   // a thing left on a market stall comes back
  state.conkerWins=s.conkerWins||0; state.quizDone=new Set(s.quiz||[]); state.wearing=s.wearing||null; state.hat=s.hat||null; state.look=s.look||{}; state.home=s.home||[]; state.homeLocked=!!s.homeLocked; if(s.name) state.name=s.name;
  if(s.garden) state.garden=s.garden; state.pet=s.pet||null; state.stone=s.stone||null; state.stoneNext=s.stoneNext||0; state.stats=s.stats||{}; state.moleDone=s.moleDone||[]; state.moleTold=s.moleTold||[]; state.track=s.track||null; state.disco=s.disco||{}; state.discoBest=s.discoBest||{}; state.kennels=s.kennels||[null]; state.petMood=s.petMood||{}; state.moodT=s.moodT||0; state.kXP=s.kXP||0; state.ev=s.ev||{}; state.eventMode=s.eventMode||"auto"; state.music=(!s.music||s.music==="video1")?"garden":s.music; state.noTips=!!s.noTips; state.trophies=s.trophies||{}; state.petXP=s.petXP||{}; state.petSurprise=s.petSurprise||[]; state.conkerAt=s.conkerAt||0; state.dug=s.dug||{}; if(s.char) state.char=s.char;
  if(s.sound===false) state.sound=false; if(s.timeMode) state.timeMode=s.timeMode; if(s.seasonMode) state.seasonMode=s.seasonMode; }catch(e){} }

function showPanel(id){ for(const p of ["menu","servers","chars"]) $(p).classList.toggle("hidden", p!==id);
  $("world").classList.toggle("hidden", id!==null); }
function toServers(){ pickServer(false); }   // no server choice: one world, straight to picking a character
function pickServer(safe){ state.safeServer=safe; showPanel("chars");
  $("chatin").disabled = safe; $("chatin").placeholder = safe ? "Safe server: chat is off" : "Type here and press Enter to chat"; }
function pickChar(sprite){ state.char=sprite; setChar(sprite); $("avatar").classList.remove("hidden");
  showPanel(null); enterRoom(START_ROOM); refreshHUD(); }

function inPoly(x,y,poly){ if(!poly||!poly.length) return false;
  if(Array.isArray(poly[0][0])) return poly.some(p=>inPoly(x,y,p));   // several floor areas
  let inside=false; for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [xi,yi]=poly[i],[xj,yj]=poly[j];
  if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi)+xi)) inside=!inside; } return inside; }

// ---- walking on a valid path: a straight line when it stays on the floor, otherwise a route over the floor you're on
//      (A* on a small grid), pulled tight so you don't zigzag ----
const floorOf=(R,x,y)=>R.zones ? (R.zones[zoneAt(R,x,y)]||R.walk) : R.walk;
const goalOf=()=>state.path ? state.path[state.path.length-1] : [state.tx,state.ty];
function segOK(a,b,poly){ const n=Math.ceil(Math.hypot(b[0]-a[0],(b[1]-a[1])*.5625)/.5)||1;
  for(let i=1;i<n;i++){ const t=i/n; if(!inPoly(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,poly)) return false; } return true; }
function findPath(a,b,poly){ if(segOK(a,b,poly)) return [b];
  const GX=1.25, GY=2, W=Math.round(100/GX)+1, H=Math.round(100/GY)+1, ok=new Uint8Array(W*H);
  for(let j=0;j<H;j++) for(let i=0;i<W;i++) ok[j*W+i]=inPoly(i*GX,j*GY,poly)?1:0;
  const cell=([x,y])=>{ const k=Math.round(y/GY)*W+Math.round(x/GX); if(ok[k]) return k; let best=-1,bd=1e9;
    for(let q=0;q<W*H;q++) if(ok[q]){ const d=Math.hypot(q%W*GX-x,((q/W|0)*GY-y)*.5625); if(d<bd){ bd=d; best=q; } } return best; };
  const s=cell(a), g=cell(b); if(s<0||g<0) return [b];
  const cost=new Float32Array(W*H).fill(Infinity), from=new Int32Array(W*H).fill(-1), open=[s]; cost[s]=0;
  const h=k=>Math.hypot((k%W-g%W)*GX,((k/W|0)-(g/W|0))*GY*.5625);
  while(open.length){ let bi=0; for(let q=1;q<open.length;q++) if(cost[open[q]]+h(open[q])<cost[open[bi]]+h(open[bi])) bi=q;
    const k=open.splice(bi,1)[0]; if(k===g) break; const i=k%W, j=k/W|0;
    for(let dj=-1;dj<=1;dj++) for(let di=-1;di<=1;di++){ const ii=i+di, jj=j+dj, n=jj*W+ii;
      if((!di&&!dj)||ii<0||jj<0||ii>=W||jj>=H||!ok[n]) continue;
      const c=cost[k]+Math.hypot(di*GX,dj*GY*.5625); if(c<cost[n]){ if(cost[n]===Infinity) open.push(n); cost[n]=c; from[n]=k; } } }
  if(g!==s && from[g]<0) return [b];
  const pts=[]; for(let k=g;k!==s&&k>=0;k=from[k]) pts.unshift([k%W*GX,(k/W|0)*GY]); pts.push(b);
  const out=[]; let cur=a, i=0;
  while(i<pts.length){ let j=pts.length-1; while(j>i && !segOK(cur,pts[j],poly)) j--; out.push(pts[j]); cur=pts[j]; i=j+1; }
  return out; }
function walkTo(x,y){ const R=ROOMS[state.room]; state.path=null;
  if(!R || flying()){ state.tx=x; state.ty=y; return; }
  const p=findPath([state.x,state.y],[x,y],floorOf(R,state.x,state.y)); [state.tx,state.ty]=p[0]; state.path=p.length>1 ? p : null; }

// ---- rooms & exits ----
// ---- travel: circle wipe between rooms (cream iris + "Loading..." orb), rocket flight Launch Pad <-> Moonbase ----
let traveling=false;
function go(key){ if(!ROOMS[key]||traveling) return; traveling=true; closePanels();
  const done=()=>{ traveling=false; }, pair=[state.room,key].sort().join();
  if(pair==="launchpad,moonbase") rocketFlight(()=>enterRoom(key), done); else circleWipe(()=>enterRoom(key), done); }
function tween(ms, f, then){ const t0=performance.now();
  const step=now=>{ const t=Math.min(1,(now-t0)/ms); f(t); if(t<1) requestAnimationFrame(step); else if(then) then(); }; requestAnimationFrame(step); }
function circleWipe(mid, done){ const w=$("wipe"), r=w.getBoundingClientRect(), cx=r.width/2, cy=r.height*.52,
    R=Math.hypot(cx, r.height-cy*0.98)*1.08, soft=R*.18;
  const set=rad=>{ const m=`radial-gradient(circle at ${cx}px ${cy}px, transparent ${rad}px, rgba(0,0,0,.55) ${rad+soft*.4}px, #000 ${rad+soft}px)`;
    w.style.maskImage=m; w.style.webkitMaskImage=m; };
  set(R); w.classList.add("on");
  tween(430, t=>set((R+soft)*(1-t*t)-soft), ()=>{ w.classList.add("loading"); mid();
    setTimeout(()=>{ w.classList.remove("loading");
      tween(480, t=>set((R+soft)*(1-(1-t)*(1-t))-soft), ()=>{ w.classList.remove("on"); done(); }); }, 380); }); }
function rocketFlight(mid, done){ const o=$("rocketfly"), c=o.querySelector("canvas"), g=c.getContext("2d"), rk=o.querySelector(".rk");
  const r=o.getBoundingClientRect(), k=Math.min(2,devicePixelRatio||1); c.width=r.width*k; c.height=r.height*k;
  const W=c.width, H=c.height, rnd=(a,b)=>a+Math.random()*(b-a);
  const stars=Array.from({length:240},()=>({x:rnd(0,W),y:rnd(0,H),z:rnd(.15,1),tw:rnd(0,6)}));
  const rocks=Array.from({length:6},()=>newRock(true));
  function newRock(any){ const n=9, rr=rnd(.012,.03)*W; return {x:rnd(0,W), y:any?rnd(0,H):-rr*2, r:rr, a:rnd(0,6), va:rnd(-1,1), vy:rnd(.18,.4)*H, vx:rnd(-.03,.03)*W,
    pts:Array.from({length:n},(_,i)=>[Math.cos(i/n*6.283)*rr*rnd(.75,1.1), Math.sin(i/n*6.283)*rr*rnd(.7,1.05)])}; }
  const neb=document.createElement("canvas"); neb.width=W; neb.height=H; const ng=neb.getContext("2d");
  ng.fillStyle=ng.createLinearGradient(0,0,0,H); ng.fillStyle.addColorStop(0,"#070c2c"); ng.fillStyle.addColorStop(1,"#03061a"); ng.fillRect(0,0,W,H);
  for(const [x,y,s,col] of [[.18,.3,.38,"rgba(70,90,160,.35)"],[.08,.65,.3,"rgba(60,40,120,.3)"],[.8,.75,.35,"rgba(40,40,130,.35)"],[.65,.2,.25,"rgba(90,50,140,.22)"]]){
    const rg=ng.createRadialGradient(x*W,y*H,0,x*W,y*H,s*W); rg.addColorStop(0,col); rg.addColorStop(1,"rgba(0,0,0,0)"); ng.fillStyle=rg; ng.fillRect(0,0,W,H); }
  let on=true, last=performance.now();
  const frame=now=>{ if(!on) return; const dt=Math.min(.05,(now-last)/1000); last=now; g.drawImage(neb,0,0);
    for(const s of stars){ s.y+=s.z*s.z*.55*H*dt; if(s.y>H){ s.y=0; s.x=rnd(0,W); } s.tw+=dt*3;
      const a=.35+.65*s.z*(.75+.25*Math.sin(s.tw)), sz=(.6+s.z*1.8)*k; g.fillStyle=`rgba(230,235,255,${a})`; g.fillRect(s.x-sz/2,s.y-sz/2,sz,sz);
      if(s.z>.85){ g.fillStyle=`rgba(200,210,255,${a*.5})`; g.fillRect(s.x-sz*2.5,s.y-.5*k,sz*5,k); g.fillRect(s.x-.5*k,s.y-sz*2.5,k,sz*5); } }
    rocks.forEach((q,i)=>{ q.y+=q.vy*dt; q.x+=q.vx*dt; q.a+=q.va*dt; if(q.y>H+q.r*2) rocks[i]=newRock(false);
      g.save(); g.translate(q.x,q.y); g.rotate(q.a); const rg=g.createRadialGradient(-q.r*.4,-q.r*.4,q.r*.1,0,0,q.r*1.1);
      rg.addColorStop(0,"#d8c6a6"); rg.addColorStop(.55,"#9a8366"); rg.addColorStop(1,"#4e4033"); g.fillStyle=rg; g.beginPath();
      q.pts.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y)); g.closePath(); g.fill();
      g.fillStyle="rgba(70,55,40,.55)"; g.beginPath(); g.arc(q.r*.25,q.r*.1,q.r*.22,0,7); g.arc(-q.r*.35,q.r*.35,q.r*.13,0,7); g.fill(); g.restore(); });
    const fx=W/2, fy=H*.86, fl=g.createRadialGradient(fx,fy,0,fx,fy,W*.09); fl.addColorStop(0,`rgba(255,200,255,${.25+Math.random()*.1})`); fl.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle=fl; g.fillRect(fx-W*.1,fy-W*.1,W*.2,W*.2);
    requestAnimationFrame(frame); };
  requestAnimationFrame(frame); o.classList.add("on");
  rk.animate([{top:"78%"},{top:"14%"}],{duration:900,easing:"cubic-bezier(.2,.8,.3,1)"});
  if(state.sound){ try{ const a=new (window.AudioContext||window.webkitAudioContext)(), n=a.createBufferSource(), b=a.createBuffer(1,a.sampleRate*2.4,a.sampleRate), d=b.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.min(1,i/8000)*Math.min(1,(d.length-i)/20000);
    const f=a.createBiquadFilter(); f.type="lowpass"; f.frequency.value=700; const gg=a.createGain(); gg.gain.value=.18;
    n.buffer=b; n.connect(f).connect(gg).connect(a.destination); n.start(); n.onended=()=>a.close(); }catch(e){} }
  setTimeout(()=>{ mid(); o.classList.remove("on"); setTimeout(()=>{ on=false; done(); }, 450); }, 2500); }
function useExit(e, el){
  if(e.swim && !isDuck() && !el._walked) return toast("That way is across the water! Wear a Duck Costume to swim there (grow one from a Duck Seed at Alf's Shop).");
  if((e.to||e.door||e.walk) && !el._walked && !traveling) return walkToExit(e, el);
  el._walked=false; el.classList.add("used");
  setTimeout(()=>{ el.classList.remove("used");
    if(e.to) go(e.to);
    else if(e.act==="shop") openShop();
    else if(e.act==="stalls") stallEnter();
    else if(e.act==="game") e.game==="busybee" ? openBusyBee() : openGame(e.game);
    else if(e.act==="chest") openChest();
    else if(e.act==="jigwall") jigWall();
    else if(e.act==="alf") alfSay(pick(ALF_HI));
    else if(e.act==="compost") compost();
    else if(e.act==="rocket") boardRocket();
    else if(e.act==="fish") goFishing();
    else if(e.act==="santa") grottoSanta();
    else if(e.act==="tdoor") tomatoDoor(e);
    else if(e.act==="note") toast(e.msg); }, 280); }
// ---- tomatoes: click to pick (+5 orbs, rarely a Golden Tomato for +20); each plant regrows a while later ----
const tomatoes={}; // "room:i" -> {at: when it is ripe again, gold}
function placeTomatoes(R){ (R.tomatoes||[]).forEach((t,i)=>{ const s=tomatoes[state.room+":"+i] ||= {at:0, gold:netTomOn()?false:Math.random()<1/12};
  if(Date.now()>=s.at) addTomato(i,t,s,false); }); }
function addTomato(i,[x,y,h],s,grow){ const d=document.createElement("div"), W=h*.75/10, Hh=h/5.625;
  d.className="tomato"+(s.gold?" gold":"")+(grow?" grow":""); d.dataset.i=i;
  d.style.cssText=`left:${x/10-W/2}%;top:${y/5.625-Hh}%;width:${W}%;height:${Hh}%`;
  d.innerHTML=tomatoSVG(s.gold)+`<span class="tip">${s.gold?"A Golden Tomato!":"Pick the tomato"}</span>`;
  d.onclick=ev=>{ ev.stopPropagation(); goPick(d,s,x/10,y/5.625); }; $("npcs").appendChild(d); }
const GIANT_NO="You're a Tomato Monster! You can't pick tomatoes until you change back.";
function touching(el){ const a=$("avatar").getBoundingClientRect(), t=el.getBoundingClientRect();   // your body: the middle of your box, not its empty edges
  return a.left+a.width*.25<t.right && a.right-a.width*.25>t.left && a.top+a.height*.15<t.bottom && a.bottom>t.top; }
function goPick(d,s,bx,by){ if(Date.now()<(state.giantUntil||0)) return toast(GIANT_NO);
  reach(d,bx,by,()=>pickTomato(d,s),"You can't reach that tomato from here."); }
// walk over to a thing on the floor (on a valid path, to the spot on your floor nearest it) and act when you touch it
function reach(d,bx,by,done,far){ const R=ROOMS[state.room], poly=floorOf(R,state.x,state.y); let best=null, bd=1e9;
  for(let yy=0;yy<=100;yy+=1) for(let xx=0;xx<=100;xx+=1) if(inPoly(xx,yy,poly)){ const q=Math.hypot(xx-bx,(yy-by)*.5625); if(q<bd){ bd=q; best=[xx,yy]; } }
  if(!best || bd>5) return toast(far+" Try one of the doors!");
  clearInterval(reach.w); if(touching(d)) return done();
  walkTo(best[0],best[1]); const goal=goalOf().join(), t0=Date.now();
  reach.w=setInterval(()=>{ if(!d.isConnected || goalOf().join()!==goal || Date.now()-t0>15000) return clearInterval(reach.w);
    if(touching(d)){ clearInterval(reach.w); done(); } }, 60); }
function pickTomato(d,s){ if(state.inv.length>=200) return toast("Inventory full (200)!");
  if(Date.now()<(state.giantUntil||0)) return toast(GIANT_NO);
  if(netTomOn() && !d._ok){ if(d._asked) return; d._asked=true; return netSend({t:"pick", i:+d.dataset.i}); }   // online: the server says if it's still there
  if(d._ok!==undefined) s.gold=d._gold;
  const orbs=s.gold?20:5; state.orbs+=orbs; state.inv.push({id:s.gold?"golden_tomato":"tomato"});
  toast(s.gold?"WOW! A Golden Tomato!! +20 orbs":"You Picked up a Tomato!! +5 orbs");
  const p=document.createElement("div"); p.className="plus"; p.textContent="+"+orbs; p.style.left=(parseFloat(d.style.left)+parseFloat(d.style.width)/2)+"%"; p.style.top=d.style.top;
  $("npcs").appendChild(p); setTimeout(()=>p.remove(),1200);
  d.classList.add("picked"); setTimeout(()=>d.remove(),450);
  if(!netTomOn()){ s.at=Date.now()+(28+Math.random()*32)*1000; s.gold=Math.random()<1/12; } refreshHUD(); save();
  if(state.room==="tomatocave" && !netTomOn()) meterSteal(); }   // online the server fills the meter for each pick
// online, a room's tomatoes come from the server, so everyone sees the same ones (server.js pick/toms)
const netTomOn = () => !!(NET.on && NET.me && NET.ws);
function netTomato(m){ const R=ROOMS[state.room]; if(!R||!R.tomatoes) return;
  const el = i => document.querySelector(`.tomato[data-i="${i}"]:not(.picked)`);
  if(m.t==="toms"){ if(m.room!==netRoomKey()) return; const now=Date.now();
    R.tomatoes.forEach((t,i)=>{ const v=m.s[i]; tomatoes[state.room+":"+i] = v ? {at:now+v.in, gold:v.gold} : {at:0, gold:false}; });
    document.querySelectorAll(".tomato:not(.picked)").forEach(d=>d.remove()); placeTomatoes(R); return; }
  const s=tomatoes[state.room+":"+m.i]; if(!s) return;
  if(m.t==="tom"){ s.at=Date.now()+m.in; s.gold=m.gold; const d=el(m.i); if(d){ d.classList.add("picked"); setTimeout(()=>d.remove(),450); } return; }
  // picked: the server's answer to your own pick
  const d=document.querySelector(`.tomato[data-i="${m.i}"]`); if(!d) return; d._asked=false;
  if(!m.ok){ toast("Too slow! Someone else picked that tomato."); d.classList.add("picked"); setTimeout(()=>d.remove(),450); return; }
  d._ok=true; d._gold=m.gold; d.classList.remove("picked"); pickTomato(d,s); }
// exits: you walk (or swim) to the sign, door or arrow first, and only go through once you touch it.
// Click somewhere else on the way and you've changed your mind: you stay. (the check is in the movement loop)
let exitWalk=null;
function exitSpot(e){ const R=variantOf(ROOMS[state.room]);
  if(e.swim) return [(e.r[0]+e.r[2])/20, (e.r[1]+e.r[3])/11.25];          // the middle of the water way
  const x = e.r ? (e.r[0]+e.r[2])/20 : ({left:0,right:100}[e.edge] ?? e.at),
        y = e.r ? e.r[3]/5.625+1     : ({top:0,bottom:100}[e.edge] ?? e.at);
  return inPoly(x,y,R.walk) ? [x,y] : nearestFloor(R,x,y); }
const zoneAt=(R,x,y)=>R.zones ? R.zones.findIndex(z=>inPoly(x,y,z)) : 0;
const NO_WAY="You can't walk there from here. Try one of the doors!";
function walkToExit(e, el){ const [x,y]=exitSpot(e); const R=ROOMS[state.room]; if(zoneAt(R,x,y)!==zoneAt(R,state.x,state.y)) return toast(NO_WAY); el.classList.add("used"); walkTo(x,y); exitWalk={e,el,x,y}; }
function touchesExit(w){ const r=w.e.r; if(Math.hypot(state.x-w.x,state.y-w.y)<1.2) return true;
  return !!r && state.x>=r[0]/10 && state.x<=r[2]/10 && state.y>=r[1]/5.625 && state.y<=r[3]/5.625+2; }
function enterRoom(key){ const R = variantOf(ROOMS[key]); let [sx,sy]=ROOMS[key].start||[50,88];
  if(!inPoly(sx,sy,R.walk)) [sx,sy]=nearestFloor(R,sx,sy);
  state.room=key; state.x=state.tx=sx; state.y=state.ty=sy;
  const src = "assets/"+R.img+BUST;
  $("bg").src = src; $("bandbg").src = src; $("bandbg").classList.remove("hidden");
  $("roomlabel").textContent = R.name; $("roomlabel").classList.toggle("hidden", !R.label);
  const ex = $("exits"); ex.innerHTML="";
  for(const e of R.exits){ const d=document.createElement("div");
    if(e.r){ const [x1,y1,x2,y2]=e.r, X=x1/10, Y=y1/5.625, W=(x2-x1)/10, H=(y2-y1)/5.625;
      d.className="exit sign"+(e.cave?" cave":"")+(e.soft?" soft":"")+(e.board?" board":""); d._e=e;
      d.style.cssText=`left:${X}%;top:${Y}%;width:${W}%;height:${H}%`;
      const lit=document.createElement("i"); lit.className="lit";
      lit.style.cssText=`background-image:url('${src}');background-size:${10000/W}% ${10000/H}%;`+
        `background-position:${W>=100?0:X/(100-W)*100}% ${H>=100?0:Y/(100-H)*100}%`; d.appendChild(lit);
      if(e.r2){ // the door under the sign: part of the same exit, so hovering either lights both
        const [a1,b1,a2,b2]=e.r2, p=document.createElement("i"); p.className="part";
        p.style.cssText=`left:${(a1-x1)/(x2-x1)*100}%;top:${(b1-y1)/(y2-y1)*100}%;width:${(a2-a1)/(x2-x1)*100}%;height:${(b2-b1)/(y2-y1)*100}%`;
        const X2=a1/10, Y2=b1/5.625, W2=(a2-a1)/10, H2=(b2-b1)/5.625, l2=document.createElement("i"); l2.className="lit";
        l2.style.cssText=`background-image:url('${src}');background-size:${10000/W2}% ${10000/H2}%;background-position:${X2/(100-W2)*100}% ${Y2/(100-H2)*100}%`;
        p.appendChild(l2); d.appendChild(p); }
      if(e.hatch){ const clip=`polygon(${e.hatch.map(([a,b])=>a+"% "+b+"%").join(",")})`, hole=document.createElement("i"), lid=document.createElement("i");
        d.classList.add("hatch"); hole.className="hole"; lid.className="lid"; hole.style.clipPath=lid.style.clipPath=clip;
        lid.style.cssText+=`;background-image:url('${src}');background-size:${lit.style.backgroundSize};background-position:${lit.style.backgroundPosition}`;
        d.append(hole, lid); }
    } else {
      d.className="exit edge edge-"+e.edge;
      d.style[(e.edge==="left"||e.edge==="right")?"top":"left"] = e.at+"%";
      d.textContent = {left:"◀",right:"▶",top:"▲",bottom:"▼"}[e.edge];
    }
    const tip=document.createElement("span"); tip.className="tip"; tip.textContent=e.label; d.appendChild(tip);
    if(e.r){ const cx=(e.r[0]+e.r[2])/2; if(cx<160) tip.classList.add("tl"); else if(cx>840) tip.classList.add("tr"); } // keep it on screen
    d.onclick=ev=>{ev.stopPropagation(); useExit(e,d);}; ex.appendChild(d); }
  const np = $("npcs"); np.innerHTML="";
  for(const n of (R.npcs||[])){ const d=document.createElement("div"); d.className="npc";
    d.style.cssText=`left:${n.x}%;top:${n.y}%`; d.innerHTML=`<div class="npctag">${n.name}</div><div class="npcdot"></div>`;
    d.onclick=ev=>{ev.stopPropagation(); talkTo(n);}; np.appendChild(d); }
  markCaves(src);
  placePepe(R); placeTomatoes(R); placeNPCs(key);
  enterGarden(key==="garden"); enterShopRoom(key==="alfs_shop");
  applyDayNight(); updateFly(); enterLaunchPad(key==="launchpad"); enterHouse(key==="house"); placeJigPiece(key); moleEnter(key); showTip(key); seasonEnter(key); kennelsEnter(key); discoEnter(key);
}
function talkTo(n){
  if(n.id==="alf"){ openShop(); }
  refreshHUD(); save();
}
// A sign rect that is mostly near-black is a cave mouth / dark doorway: it gets the torch-light hover.
// exits can force it with cave:true / cave:false.
function markCaves(src){ const im=new Image(); im.onload=()=>{ if(!$("bg").src.endsWith(src.replace(/^.*\//,""))) return; // room changed meanwhile
  const c=document.createElement("canvas"); c.width=500; c.height=281; const g=c.getContext("2d",{willReadFrequently:true}); g.drawImage(im,0,0,500,281);
  for(const d of document.querySelectorAll("#exits .exit.sign")){ const e=d._e; if(e.cave!==undefined) continue;
    const [x1,y1,x2,y2]=e.r.map(v=>Math.round(v/2)), px=g.getImageData(x1,y1,Math.max(1,x2-x1),Math.max(1,y2-y1)).data;
    let dark=0; for(let i=0;i<px.length;i+=4) if(0.299*px[i]+0.587*px[i+1]+0.114*px[i+2]<42) dark++;
    d.classList.toggle("cave", dark/(px.length/4) > 0.28); } }; im.src=src; }

// ---- Pepe the owl: the original owl art, cut out of the room and animated ----
const PEPE_TIPS={treetop:"Hoo! Click one of the stands to play: Conkers or Rock, Paper, Scissors! For Conkers you need a conker, so pick one up off the floor first. Want to play a friend? Pick a game in the Games menu, and they click your badge!"};
function placePepe(R){ const old=document.querySelector(".pepe"); if(old) old.remove();
  const k=plateOf(R), b=PEPE[k]; if(!b) return;
  const d=document.createElement("div"); d.className="pepe";
  d.style.cssText=`left:${b[0]/10}%;top:${b[1]/5.625}%;width:${(b[2]-b[0])/10}%;height:${(b[3]-b[1])/5.625}%;animation-delay:-${(Math.random()*4).toFixed(2)}s`;
  d.innerHTML=["","_r","_l"].map((v,i)=>`<img class="${"frl"[i]}" src="assets/pepe/${k}${v}.png${BUST}" alt="${i?"":"Pepe"}">`).join("")+
    `<span class="tip">Pepe</span><span class="pepesay"></span>`;
  d.onclick=ev=>{ev.stopPropagation(); talkPepe(d);}; $("npcs").appendChild(d);
  // he looks around: front, then a glance right or left, then back
  const look=()=>{ if(!d.isConnected) return;
    if(d.dataset.look){ d.classList.remove("look-r","look-l"); d.dataset.look=""; setTimeout(look, 1600+Math.random()*2600); }
    else { const s=Math.random()<.55?"look-r":"look-l"; d.classList.add(s); d.dataset.look=s; setTimeout(look, 700+Math.random()*1100); } };
  setTimeout(look, 900+Math.random()*1500); }
function talkPepe(d){ d.classList.remove("hop"); void d.offsetWidth; d.classList.add("hop");
  const first=!state.pepeFound.has(state.room); state.pepeFound.add(state.room);
  const n=state.pepeFound.size, sayEl=d.querySelector(".pepesay");
  const tip=PEPE_TIPS[state.room];   // where there's something to do, he tells you how
  if(tip) npcSay(d, tip, 9); else { sayEl.textContent = first ? PEPE_LINES[n%PEPE_LINES.length] : "Hoo! You already found me here!";
  sayEl.classList.add("show"); } clearTimeout(sayEl._h); sayEl._h=setTimeout(()=>sayEl.classList.remove("show"),2600);
  if(first){ toast(n>=PEPE_TOTAL ? "PEPE QUEST COMPLETE! You found Pepe everywhere!" : "Found Pepe: "+n+"/"+PEPE_TOTAL+" locations");
    if(n>=PEPE_TOTAL){ state.orbs+=250; } }
  refreshHUD(); save(); }
function toast(msg){ const t=$("toast"); t.textContent=msg; t.classList.add("show"); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove("show"),3200); }
function refreshHUD(){ $("orbcount").textContent = state.orbs.toLocaleString(); $("invcount").textContent = "("+state.inv.length+"/200)";
  $("questbar").textContent = (typeof moleBar==="function" && moleBar()) || "Find and talk to Pepe in "+PEPE_TOTAL+" locations  "+state.pepeFound.size+"/"+PEPE_TOTAL;
  $("setsound").textContent = state.sound ? "On" : "Off"; $("settime").value = state.timeMode; $("setseason").value = state.seasonMode; $("setevent").value = state.eventMode||"auto"; $("setmusic").value = state.music||"garden"; if(window.musicTick) musicTick(); }
function closePanels(){ for(const id of ["shop","inv","quests","chat","emotes","games","settings","talk","card","molewin","kennelwin","discopop","pcard"]) $(id)?.classList.add("hidden"); }

// ---- original top bar: hotspots over the round buttons (coords in the 2760x330 bar art) ----
const HUD_SPOTS = [
  {cx:85,   cy:100, r:82, tip:"My Stuff (inventory)", fn:()=>openInv()},
  {cx:537,  cy:68,  r:52, tip:"Settings",              fn:()=>openSettings()},
  {cx:687,  cy:68,  r:52, tip:"Games",                 fn:()=>openGames()},
  {cx:840,  cy:62,  r:52, tip:"Emotes",                fn:()=>openEmotes()},
  {cx:1722, cy:62,  r:40, tip:"Safe Chat phrases",     fn:()=>openChat()},
  {cx:1855, cy:62,  r:52, tip:"Your orbs",             fn:()=>toast("You have "+state.orbs.toLocaleString()+" orbs. Earn more from quests!")},
  {cx:2530, cy:68,  r:50, tip:"Your House",            fn:()=>go("house")},
  {cx:2705, cy:95,  r:80, tip:"Map",                   fn:()=>openMap()},
  {cx:2712, cy:232, r:52, tip:"Your Garden",           fn:()=>go("garden"), art:"garden"},
  {cx:2712, cy:372, r:52, tip:"Fly! (Bee Costume)",    fn:()=>toggleFly(), art:"fly", id:"flybtn"}
];
// the bee button: shown while you wear the Bee Costume in a room where bees may fly
const FLY_BTN=`<svg viewBox="0 0 100 100"><defs><radialGradient id="fbw" cx="45%" cy="40%" r="60%"><stop offset=".7" stop-color="#a5733d"/><stop offset="1" stop-color="#5a3816"/></radialGradient>
 <radialGradient id="fbi" cx="40%" cy="30%" r="75%"><stop offset="0" stop-color="#7fb8e6"/><stop offset=".65" stop-color="#2d5f8f"/><stop offset="1" stop-color="#173452"/></radialGradient></defs>
 <circle cx="50" cy="50" r="48" fill="url(#fbw)" stroke="#3d250c" stroke-width="3"/><circle cx="50" cy="50" r="36" fill="url(#fbi)" stroke="#2a1a08" stroke-width="2.5"/>
 <g class="fw" fill="rgba(235,248,255,.85)" stroke="#5a7d99" stroke-width="1.5"><ellipse cx="40" cy="38" rx="10" ry="14" transform="rotate(-30 40 38)"/><ellipse cx="60" cy="38" rx="10" ry="14" transform="rotate(30 60 38)"/></g>
 <ellipse cx="50" cy="58" rx="17" ry="13" fill="#ffd21e" stroke="#3a2a00" stroke-width="2"/><g fill="#2a2010"><path d="M41 48q-3 10 0 20h5q-3-10 0-20z"/><path d="M53 46q-3 12 0 24h5q-3-12 0-24z"/></g>
 <circle cx="68" cy="54" r="5" fill="#2a2010"/><circle cx="69.5" cy="52.5" r="1.4" fill="#fff"/><ellipse cx="42" cy="30" rx="16" ry="7" fill="#fff" opacity=".16"/></svg>`;
// the Garden button sits under the map, as in the original; it isn't in the bar art, so it is drawn here
const GARDEN_BTN=`<svg viewBox="0 0 100 100"><defs><radialGradient id="gbw" cx="45%" cy="40%" r="60%"><stop offset=".7" stop-color="#a5733d"/><stop offset="1" stop-color="#5a3816"/></radialGradient>
 <radialGradient id="gbi" cx="40%" cy="30%" r="75%"><stop offset="0" stop-color="#55665a"/><stop offset=".6" stop-color="#1e2a22"/><stop offset="1" stop-color="#0c120e"/></radialGradient></defs>
 <circle cx="50" cy="50" r="48" fill="url(#gbw)" stroke="#3d250c" stroke-width="3"/><circle cx="50" cy="50" r="36" fill="url(#gbi)" stroke="#2a1a08" stroke-width="2.5"/>
 <g fill="#3f8a2a"><ellipse cx="34" cy="64" rx="8" ry="4" transform="rotate(-30 34 64)"/><ellipse cx="66" cy="66" rx="8" ry="4" transform="rotate(30 66 66)"/></g>
 ${[[38,46,11],[62,44,10],[50,63,10.5]].map(([x,y,r])=>`<g transform="translate(${x} ${y})">${[0,72,144,216,288].map(a=>`<ellipse cx="0" cy="${-r*.55}" rx="${r*.38}" ry="${r*.55}" fill="#ffd21e" stroke="#d98e0a" stroke-width="1" transform="rotate(${a})"/>`).join("")}<circle r="${r*.32}" fill="#8a4b0a"/><circle r="${r*.14}" cx="${-r*.1}" cy="${-r*.1}" fill="#c47a26"/></g>`).join("")}
 <ellipse cx="44" cy="30" rx="20" ry="9" fill="#fff" opacity=".18"/></svg>`;
for(const s of HUD_SPOTS){ const d=document.createElement("div"); d.className="hs";
  d.style.cssText=`left:${(s.cx-s.r)/27.6}%;top:${(s.cy-s.r)/3.3}%;width:${s.r*2/27.6}%;height:${s.r*2/3.3}%`;
  if(s.art) d.classList.add("art"); if(s.id){ d.id=s.id; d.classList.add("hidden"); }
  d.innerHTML=(s.art==="garden"?GARDEN_BTN:s.art==="fly"?FLY_BTN:"")+`<span class="tip${s.cx>2400?" tr":""}">${s.tip}</span>`;
  d.onclick=ev=>{ev.stopPropagation(); const wasOpen=false; closePanels(); s.fn();}; $("hudbar").appendChild(d); }
$("chatin").addEventListener("keydown", e=>{ if(e.key!=="Enter") return; const t=$("chatin").value.trim();
  if(t){ if(chatOK(t)){ say(t); quizHear(t); } else toast(CHAT_OOPS); $("chatin").value=""; } $("chatin").blur(); });

// ---- inventory ("My Stuff"): parchment card like the original's, item grid by category, stacked counts ----
const INV_TABS=[["All Items",null],["Seeds","seed"],["Plants","plant"],["Furniture","furniture"],["Food","food"],["Pets","pet"],["Machines","machine"],["Collectables","collectable"],["Costumes","costume"]];
let invTabI=0, invPageI=0, invSel=null;
function openInv(tab){ closePanels(); if(tab!==undefined){ invTabI=tab; invPageI=0; } $("inv").classList.remove("hidden"); renderInv(); }
function invStacks(){ const m=new Map(); for(const x of state.inv) m.set(x.id,(m.get(x.id)||0)+1);
  return [...m].map(([id,n])=>({id,n,it:ITEMS[id]||{name:id,kind:"?"}})); }
function renderInv(){ const [tn,kind]=INV_TABS[invTabI], P=20; $("invtab").textContent=tn;
  const list=invStacks().filter(x=>!kind||x.it.kind===kind), pages=Math.max(1,Math.ceil(list.length/P)); invPageI=Math.min(invPageI,pages-1);
  const g=$("invgrid"); g.innerHTML="";
  for(let i=0;i<P;i++){ const x=list[invPageI*P+i], b=document.createElement("button"); b.className="slot"+(x&&x.id===invSel?" sel":"");
    if(x){ b.innerHTML=iconOf(x.id)+(x.n>1?`<i>${x.n}</i>`:""); b.onmouseenter=()=>$("invcap").textContent=x.it.name+(x.n>1?" x"+x.n:"");
      b.onmouseleave=()=>$("invcap").textContent=""; b.onclick=()=>{ invSel=x.id; renderInv(); }; } else b.disabled=true;
    g.appendChild(b); }
  $("invpage").textContent=(invPageI+1)+" / "+pages; renderInvDetail(); refreshHUD(); }
function renderInvDetail(){ const el=$("invdetail"), x=invStacks().find(q=>q.id===invSel);
  if(!x){ invSel=null; el.innerHTML=`<img class="me" src="assets/sprites/${state.char}" alt=""><p><b>${state.inv.length}</b> / 200 items</p><button class="hbtn" onclick="openCard()">My Card</button><p class="hint">${state.inv.length
    ? "Click an item to look at it." : "Your bag is empty. Buy seeds at Alf's Shop in Buzz Market, or pick tomatoes in the Tomato Cave!"}</p>`; return; }
  const it=x.it, acts=[]; const sell=stallSellUI(x); if(sell) acts.push(sell); if(it.kind==="seed") acts.push(`<button class="hbtn" onclick="invUse('plant')">Plant</button>`);
  if(it.kind==="food") acts.push(`<button class="hbtn" onclick="invUse('eat')">Eat</button>`+(state.pet?` <button class="hbtn" onclick="invUse('feed')">Feed my pet</button>`:""));
  if(it.kind==="pet") acts.push(inKennel(x.id) ? `<button class="hbtn" onclick="openKennels()">In a kennel: Kennels</button>` : `<button class="hbtn" onclick="invUse('walk')">${state.pet===x.id?"Put away":"Walk with me"}</button> <button class="hbtn" onclick="openKennels()">Kennels</button>`);
  if(it.kind==="costume") acts.push(`<button class="hbtn" onclick="invUse('wear')">${state.wearing===x.id||state.hat===x.id?"Take off":"Wear"}</button>`);
  el.innerHTML=`<div class="big">${iconOf(x.id)}</div><h3>${it.name}</h3><p class="kind">${INV_TABS.find(t=>t[1]===it.kind)?.[0]||""} · you have ${x.n}</p>
    <p>${it.desc||KIND_DESC[it.kind]||""}</p><div>${acts.join(" ")}</div><button class="link" onclick="invSel=null;renderInv()">◀ Back</button>`; }
function invUse(a){ const i=state.inv.findIndex(x=>x.id===invSel), it=ITEMS[invSel]; if(i<0) return;
  if(a==="wear"){ const slot=it.hat?"hat":"wearing", on = state[slot]!==invSel; state[slot] = on ? invSel : null; setChar(state.char); save(); renderInv();
    return toast(!on ? "You took off the "+it.name+"." : invSel==="bee_costume" ? "You put on the Bee Costume. Bzzz! In Timber Town, Buzz Market, Lazy Lagoon, Jigsaw Cavern and Moonlit Falls, click the bee button to fly!"
      : invSel==="duck_costume" ? "Quack! You're a duck. Click the water in Lazy Lagoon or Jungle Falls to swim, and go fishing!"
      : invSel==="space_suit" ? "You put on the Space Suit. Now you can board the rocket at the Launch Pad!" : "You put on the "+it.name+"!"); }
  if(a==="walk"){ state.pet = state.pet===invSel ? null : invSel; placePet(); save(); renderInv();
    return toast(state.pet ? "Your "+it.name.replace(" (RARE)","")+" is following you! Click it and it will dig for treasure." : "Your pet went home."); }
  if(a==="plant"){ if(state.room!=="garden") return toast("Seeds can only be planted in your Garden!");
    closePanels(); return plantSeed(invSel); }
  if(a==="eat") toast("Yum! You ate the "+it.name+".");
  if(a==="feed"){ petXP(25); moodAdd(state.pet,35); toast("Your pet gobbled up the "+it.name+"! +25 XP, and it's happier"); }
  state.inv.splice(i,1); save(); renderInv(); }
function invTab(d){ invTabI=(invTabI+d+INV_TABS.length)%INV_TABS.length; invPageI=0; renderInv(); }
function invPage(d){ invPageI=Math.max(0,invPageI+d); renderInv(); }
setInterval(()=>{ // tomatoes ripen again while you are in the room
  const R=ROOMS[state.room]; if(R&&R.tomatoes&&!traveling) R.tomatoes.forEach((t,i)=>{ const s=tomatoes[state.room+":"+i];
    if(s&&Date.now()>=s.at&&!document.querySelector(`.tomato[data-i="${i}"]:not(.picked)`)) addTomato(i,t,s,true); }); },1000);
function openQuests(){ closePanels(); const s=$("quests"); s.classList.remove("hidden");
  $("questlist").innerHTML =
   `<div class="qrow"><b>Find and talk to Pepe the owl in ${PEPE_TOTAL} locations</b> — ${state.pepeFound.size}/${PEPE_TOTAL}</div>
    <div class="qrow"><b>Win 5 Conker Games</b> — ${state.conkerWins}/5</div>` +
   `<div class="qrow"><b>Answer three of Grandma's questions in Timber Town</b> — she gives you a Chest Key</div>
    <div class="qrow"><b>Golden stones</b> — ${state.stone?`${state.stone.n}/3 found: the next riddle points somewhere...`:"rare! Keep an eye out for a golden stone"}</div>
    <div class="qrow"><b>Mole's quests (his molehill is in Lazy Lagoon)</b> — ${MOLE_Q.filter(moleDone).length}/${MOLE_Q.length} done${MOLE_Q.some(moleReady)?" · a reward is waiting!":""}</div>
    <div class="qrow"><b>Open a treasure chest (Cave or Corridor)</b> — you have ${state.inv.filter(x=>x.id==="chest_key").length} Chest Key(s)</div>`; }
function openChat(){ if(state.safeServer) return toast("SAFE SERVER: chat is disabled here.");
  const s=$("chat"); s.classList.remove("hidden"); const g=$("chatphrases"); g.innerHTML="";
  for(const p of SAFE_CHAT){ const b=document.createElement("button"); b.className="hbtn"; b.textContent=p;
    b.onclick=()=>{ say(p); s.classList.add("hidden"); }; g.appendChild(b); } }
// Emotes and Games drop down from their buttons in the top bar, made like My Stuff: slots on a parchment page
function openEmotes(){ const s=$("emotes"), open=!s.classList.contains("hidden"); closePanels(); if(open) return;
  s.classList.remove("hidden"); const g=$("emotegrid"); g.innerHTML="";
  for(const e of EMOTES){ const b=document.createElement("button"); b.className="slot"; b.textContent=e;
    b.onclick=()=>{ say(e,true); s.classList.add("hidden"); }; g.appendChild(b); } }
// Games: ask someone here to Rock, Paper, Scissors or Conkers. Your badge shows by you; whoever clicks it plays with you.
function openGames(){ const s=$("games"), open=!s.classList.contains("hidden"); closePanels(); if(open) return;
  s.classList.remove("hidden"); const g=$("gamegrid"); g.innerHTML="";
  for(const [k,G] of Object.entries(PLAY_GAMES)){ const b=document.createElement("button"); b.className="dgame";
    b.innerHTML=`<span class="slot"><img src="assets/npc/${G.icon}${BUST}" alt=""></span><span class="caption">${G.name}</span>`;
    b.onclick=()=>gameEmote(k); g.appendChild(b); } }
function openSettings(){ refreshHUD(); $("settings").classList.remove("hidden"); }
function toggleSound(){ state.sound=!state.sound; refreshHUD(); save(); toast("Sound "+(state.sound?"on":"off"));
  const p=document.querySelector("#gamebox ruffle-player"); if(p) p.volume = state.sound?1:0; }
function say(text, big){ const b=$("bubble"); b.textContent=text; b.classList.toggle("big", !!big); b.classList.add("show");
  clearTimeout(b._h); b._h=setTimeout(()=>b.classList.remove("show"),3000); }
// the map's places: [room, x1,y1,x2,y2] in the island picture (993 x 833 px), later ones on top. Only one screenshot of
// the original map survives (the mouse on the Disco), so where each place sits is read from the picture itself.
// placed by the player who played the original (2026-12-13); later entries sit on top where boxes touch
const MAP_SPOTS = [["house",201,430,406,572],["lagoon",736,377,900,492],["disco",487,655,745,802],["moonbase",145,25,322,197],
  ["treetop",439,63,615,208],["paint",665,76,854,243],["jigsaw",645,240,750,405],["boatdrop",489,244,631,320],["jungle",438,319,627,399],
  ["market",370,385,541,489],["town",449,484,682,618],["garden",425,495,500,578]];
function openMap(){ const isle=$("mapisle"), here=()=>{ $("mapname").textContent=ROOMS[state.room].name; };
  if(!isle.querySelector(".mapspot")) for(const [k,x1,y1,x2,y2] of MAP_SPOTS){ const d=document.createElement("div"); d.className="mapspot";
    d.style.cssText=`left:${x1/9.93}%;top:${y1/8.33}%;width:${(x2-x1)/9.93}%;height:${(y2-y1)/8.33}%`;
    d.onmouseenter=()=>{ $("mapname").textContent=ROOMS[k].name; }; d.onmouseleave=here;
    d.onclick=()=>{ closeMap(); if(k!==state.room) go(k); }; isle.appendChild(d); }
  here(); $("mapov").classList.remove("hidden"); }
function closeMap(){ $("mapov").classList.add("hidden"); }
function applyDayNight(){ const R=ROOMS[state.room]; // rooms with their own night plate need no blue tint
  const tint = isNight() && !(R && ((R.night&&R.night.img) || R.nightOnly));
  $("tint").style.background = tint ? "rgba(10,15,60,.32)" : "rgba(0,0,0,0)"; }
function setMode(kind, v){ state[kind]=v; save(); if(state.room) enterRoom(state.room); }

// ---- original Flash mini-games, in-world (Ruffle) ----
function withRuffle(cb){ if(window.RufflePlayer && window.RufflePlayer.newest) return cb();
  window.RufflePlayer = window.RufflePlayer || {};
  window.RufflePlayer.config = {autoplay:"on", unmuteOverlay:"hidden", splashScreen:false, letterbox:"on", contextMenu:"off"};
  const s=document.createElement("script"); s.src="../ruffle/ruffle.js"; s.onload=cb;
  s.onerror=()=>toast("Couldn't load the Flash player (ruffle/ruffle.js)."); document.head.appendChild(s); }
function openGame(id){ if(MG.has(id)) return MG.open(id); const G=GAMES[id]; closePanels();
  $("gametitle").textContent=G.title; $("gameov").classList.remove("hidden");
  const box=$("gamebox"); box.innerHTML="";
  const r=$("screen").getBoundingClientRect(), maxW=r.width*0.9, maxH=r.height*0.78, k=Math.min(maxW/G.w, maxH/G.h);
  box.style.width=(G.w*k)+"px"; box.style.height=(G.h*k)+"px";
  withRuffle(()=>{ const p=window.RufflePlayer.newest().createPlayer(); box.appendChild(p);
    p.volume = state.sound?1:0; p.load({url:G.swf, autoplay:"on", unmuteOverlay:"hidden", splashScreen:false}); gameT0=Date.now(); }); }
function closeGame(){ $("gamebox").innerHTML=""; $("gameov").classList.add("hidden");
  if(gameT0){ const o=playPay(gameT0); gameT0=0; if(o) toast(`+${o} orbs for playing!`); } }
// The original Flash games' code is scrambled and never reports a score, so they pay for time played:
// 1 orb every 3 seconds, at least 15 seconds, at most 60 orbs a game.
let gameT0=0;
function playPay(t0){ const s=(Date.now()-t0)/1000; if(!t0||s<15) return 0; const o=Math.min(60,Math.floor(s/3)); state.orbs+=o; refreshHUD(); save(); return o; }

// ---- movement loop ----
setInterval(()=>{ const dx=state.tx-state.x, dy=state.ty-state.y, d=Math.hypot(dx,dy);
  const av=$("avatar"), moving=d>0.35; av.classList.toggle("walk", moving);
  const Rm=ROOMS[state.room]; av.classList.toggle("swim", !!(Rm&&Rm.water&&isDuck()&&!flying()&&inPoly(state.x,state.y,Rm.water)&&!inPoly(state.x,state.y,Rm.walk)));
  if(moving){ const sp=Math.min(d,flying()?2.1:1.3); state.x+=dx/d*sp; state.y+=dy/d*sp; if(Math.abs(dx)>0.2) state.facing=dx<0?-1:1;
    // which way you face: walking up the screen shows your back, down shows your front, sideways the side view
    const ax=Math.abs(dx)*10, ay=Math.abs(dy)*5.625; setView(ay>ax*1.15 ? (dy<0?"back":"front") : "side"); }
  if(state.path){ const [wx,wy]=state.path[0];
    if(state.tx!==wx || state.ty!==wy) state.path=null;                                 // sent somewhere else
    else if(!moving){ state.path.shift(); if(state.path.length) [state.tx,state.ty]=state.path[0]; else state.path=null; } }
  if(exitWalk){ const w=exitWalk, [gx,gy]=goalOf();
    if(gx!==w.x || gy!==w.y || !w.el.isConnected){ w.el.classList.remove("used"); exitWalk=null; }   // walked off another way
    else if(touchesExit(w)){ exitWalk=null; w.el._walked=true; useExit(w.e, w.el); } }
  av.style.left=state.x+"%"; av.style.top=state.y+"%";
  const hPct=avatarH(state.y), [rw,rh]=RIG[kid()]; av.style.width=hPct*rw/rh*0.5625+"%";
  av.style.transform=`translate(-50%,-100%) scaleX(${state.facing})`;
  const b=$("bubble"); b.style.left=state.x+"%"; b.style.top=Math.max(4, state.y - hPct*1.05)+"%"; },30);
$("room").addEventListener("click", e=>{
  if($("world").classList.contains("hidden")) return;
  if(e.target.closest(".exit,.npc,.pepe,.panel-float,.gran,.hill,.tmon,.plant,.stone,.pet,.conker,#gtools,#seedpick,#talk,#found,#shop,#ask,#alfsay,.mwall,.mpot,.fuelplant,.fuelnest,.jigpiece,.oflower,.molehill,.molepit,.ravatar,.fconker,.ginv,.sboard,.drop,#pcard,.kennel,#kennelwin,#discopop,.snpc,.shunt,.pumpkin,#molewin,#jetov,#card,.furni,.hpanel,#htools")) return;
  const ar=$("avatar").querySelector(".bd").getBoundingClientRect();     // click yourself: your Player Card
  if(e.clientX>ar.left+ar.width*.2 && e.clientX<ar.right-ar.width*.2 && e.clientY>ar.top+ar.height*.08 && e.clientY<ar.bottom-ar.height*.1) return openCard();
  if(state.stallSlot!=null) return stallDown();   // click the ground from your market stall: you hop down
  const r=$("room").getBoundingClientRect();
  const x=(e.clientX-r.left)/r.width*100, y=(e.clientY-r.top)/r.height*100;
  if(state.room==="garden" && gtool && gtool!=="water" && gtool!=="cut" && gardenClick(x,y)!==false) return;
  const R=ROOMS[state.room]; if(!R) return;
  if(R.zones && !flying() && inPoly(x,y,R.walk) && zoneAt(R,x,y)!==zoneAt(R,state.x,state.y)) return toast(NO_WAY);
  if(inPoly(x,y,R.walk) || (flying() && y>24 && x>2 && x<98)){ walkTo(x,y); return; } // bees fly anywhere
  if(R.water && inPoly(x,y,R.water)){ if(isDuck()){ state.tx=x; state.ty=y; } else toast("Brrr, the water's deep! Wear a Duck Costume to swim (grow one from a Duck Seed at Alf's Shop)."); } });
// fishing: ducks swim out to the fishing spot, then fish
function goFishing(){ const R=ROOMS[state.room];
  if(!isDuck()) return toast("You need to be a duck to swim out and fish! Grow a Duck Costume from a Duck Seed (Alf's Shop) and wear it.");
  const [x,y]=R.fishAt||[state.x,state.y]; state.tx=x; state.ty=y; const t0=Date.now();
  const w=setInterval(()=>{ if(Math.hypot(state.x-x,state.y-y)<1.2 || Date.now()-t0>5000 || state.tx!==x){ clearInterval(w); if(state.tx===x) openGame("fishing"); } },60); }
document.addEventListener("keydown", e=>{ if(e.key==="Escape"){ closePanels(); MG.close(); if(!$("gameov").classList.contains("hidden")) closeGame(); if(!$("bbov").classList.contains("hidden")) closeBusyBee(); if(!$("jetov").classList.contains("hidden")) landJet(); } });
// a brand-new game (250 orbs, empty bag), kept before anything loads: an account the server has nothing saved for starts from
// this, never from whatever the browser had (tabs share one browser save, so that could be another account's things)
const FRESH_SAVE = (()=>{ const had=localStorage.getItem("gpw_save"); save(); const f=localStorage.getItem("gpw_save");
  if(had===null) localStorage.removeItem("gpw_save"); else localStorage.setItem("gpw_save", had); return f; })();
load();
// testing, on your own computer only: open /play/?orbs=5000 to get 5000 extra orbs (the address is cleaned up so a reload doesn't add them again)
if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname)){ const n=+new URLSearchParams(location.search).get("orbs"); if(n>0){ state.orbs+=n; save(); history.replaceState(null,"",location.pathname); } }
