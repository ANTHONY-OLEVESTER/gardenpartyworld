// Room data. Coordinates are in a 1000 x 562.5 view of each 16:9 room image.
//  walk:  polygon of walkable floor (percent of the room, x 0-100 / y 0-100).
//  exits: r:[x1,y1,x2,y2] = a sign/door/board in the picture; hovering makes it glow, clicking uses it.
//         edge:"left|right|top|bottom" + at:% = an exit with no sign (drawn as a wooden arrow).
//         to:<room>  or  act:"shop" | act:"game",game:"busybee|jet" | act:"note",msg:"..."
//         act:"pick" = pick a tomato (Tomato Cave)
//         r2:[x1,y1,x2,y2] = a second part of the same exit (a door under its sign): both light up together.
//  walk/water may be written in view px with V([...]) (1000 x 562.5); water = where a duck can swim (fishing).
//  label: true when the picture has no room-name plank of its own.
//  night:{img,exits} / winter:{img,exits}: another plate of the same room, used at night (7pm-6am)
//         or in winter (Dec-Feb); fields given replace the room's own. nightOnly: the plate is a night scene.
const V = pts => pts.map(([x,y]) => [x/10, +(y/5.625).toFixed(1)]);
window.ROOMS = {
 town: {name:"Timber Town", img:"rooms_clean/timber_town.png", fly:true,
   walk:V([[25,300],[250,285],[450,300],[650,312],[680,395],[665,445],[690,500],[600,530],[400,548],[245,548],[245,505],[205,450],[90,440],[55,470],[20,470]]),
   exits:[{to:"garden", r:[118,200,196,235], r2:[138,232,180,298], label:"Garden"},
          {to:"market", r:[325,250,405,298], r2:[200,140,330,262], label:"Buzz Market"},   // r2: the huts and the path up to them
          {to:"jungle", r:[450,222,520,258], r2:[418,128,545,222], label:"Jungle Falls"},   // r2: the bridge, the falls and the path
          {to:"lagoon", r:[525,265,620,308], label:"Lazy Lagoon"},
          {to:"disco",  r:[700,238,772,292], r2:[772,285,815,352], label:"Disco"},
          {to:"hut",    r:[595,480,705,540], label:"Friendship Hut"},
          {to:"launchpad", edge:"left", at:42, label:"Launch Pad"}]},
 // your own garden: the empty plate, so whatever you plant is the only thing in it.
 // (garden_winter.png is another player's decorated garden, so it isn't used here)
 garden: {name:"My Garden", img:"rooms_clean/garden_summer.png", label:true, walk:[[8,52],[92,52],[96,98],[4,98]],
   exits:[{to:"town", edge:"left", at:62, label:"Timber Town"},
          {to:"house", r:[50,172,190,356], label:"Climb the mushrooms up to your House", cave:false, soft:true},
          {to:"town", r:[903,255,957,338], label:"Timber Town"},
          {act:"compost", r:[0,468,125,562], label:"Compost box"}]},
 house: {get name(){ return typeof state!=="undefined" && state.name ? state.name+"'s House" : "Your House"; },   // starts empty: see house.js
   img:"rooms_clean/house_start.png", start:[22,88], walk:V([[70,300],[400,295],[740,300],[760,330],[740,355],[890,400],[895,450],[860,470],[700,500],[420,515],[140,520],[110,480],[80,400]]),
   exits:[{to:"garden", r:[100,512,240,562], label:"Stairs down to your Garden"},
          {to:"treehouse", edge:"right", at:75, label:"Treehouse"}]},
 market: {name:"Buzz Market", img:"rooms_clean/buzz_market_day.png", fly:true, walk:V([[30,340],[250,325],[500,330],[600,360],[610,548],[30,548]]),
   exits:[{to:"alfs_shop", door:true, r:[112,245,195,368], label:"Alf's Shop"},
          {to:"town", r:[845,445,930,505], label:"Timber Town"},
          {act:"stalls", door:true, r:[794,340,866,414], label:"Market Stalls: sell your things!"}],
   night:{img:"rooms_clean/buzz_market.png",
     exits:[{to:"alfs_shop", door:true, r:[108,238,172,345], label:"Alf's Shop"},
            {to:"town", r:[838,450,925,508], label:"Timber Town"},
            {act:"stalls", door:true, r:[792,340,862,412], label:"Market Stalls: sell your things!"}]}},
 // inside the SHOP door in Buzz Market (plate rebuilt from gameplay video): click the shelves for the seed panel
 alfs_shop: {name:"Alf's Shop", img:"rooms_clean/alfs_shop.png", walk:[[50,66],[64,66],[70,76],[65,87],[49,88],[45,78]], start:[64,74],
   exits:[{to:"market", door:true, r:[648,322,694,398], label:"Buzz Market"},
          {act:"shop", r:[306,226,468,330], label:"Seeds shelf", soft:true},
          {act:"shop", r:[556,250,620,368], label:"Seeds shelf", soft:true},
          {act:"alf", r:[372,330,442,396], label:"Alf", soft:true}]},
 disco: {name:"Disco", img:"rooms_clean/disco.png", walk:[[8,52],[92,52],[95,97],[5,97]],
   exits:[{to:"town", r:[30,140,170,335], label:"Timber Town (stairs)"},
          {act:"game", game:"dance", r:[742,8,908,108], label:"Today's Top Players: Disco Dance", cave:false}]},
 // the floor is the stone slabs; the rest is water: the lake under the tunnel (swim to Jungle Falls),
 // along the bottom, and the channel at the right (swim to Lazy Lagoon). swim:true = ducks only, swim there.
 cave: {name:"Cave", img:"rooms_clean/cave.png", label:true, start:[45,80],
   walk:V([[265,365],[330,352],[470,352],[560,372],[650,398],[720,410],[770,438],[880,440],[950,468],[940,500],[700,498],[420,500],[320,482],[305,450],[262,425]]),
   water:V([[100,175],[330,175],[342,330],[270,358],[255,430],[305,482],[330,505],[880,505],[888,375],[965,375],[975,562],[0,562],[0,420],[60,380],[100,300]]),
   exits:[{to:"jungle", r:[130,175,340,345], label:"Swim to Jungle Falls (ducks only)", cave:true, swim:true},
          {to:"lagoon", r:[886,377,962,513], label:"Swim to Lazy Lagoon (ducks only)", cave:true, swim:true},
          {to:"tomatocave", edge:"left", at:66, label:"Tomato Cave"},
          {to:"tunnel", edge:"bottom", at:50, label:"Tunnel"},
          {act:"chest", r:[570,325,640,400], label:"A lost treasure chest!", cave:false}]},
 // Tomato Cave (layout from a player who played the original, 2026-12-13): you arrive on the steps under the EXIT;
 // two floors that don't join: the upper decks on the right, and the left deck + its steps + the ground. Six doors
 // link them: each one lets you out of a random other door. The thermometer is the tomato meter (npcs.js).
 tomatocave: {name:"Tomato Cave", img:"rooms_clean/tomato_cave.png", start:[80,38],
   zones:[V([[515,205],[600,196],[690,212],[760,208],[828,168],[888,172],[872,200],[825,238],[900,250],[1000,262],[1000,398],
             [900,404],[800,378],[735,318],[700,292],[620,294],[555,272]]),
          V([[35,255],[55,195],[150,178],[275,205],[295,235],[250,288],[310,400],[320,322],[400,284],[470,268],[545,288],
             [600,330],[640,352],[640,430],[755,434],[800,470],[880,538],[1000,550],[1000,562],[0,562],[0,548],[140,548],
             [215,522],[240,470],[285,440],[190,322],[120,332],[40,330]])],
   exits:[{to:"lagoon", door:true, r:[838,88,885,178], r2:[812,42,893,78], label:"Exit (Lazy Lagoon)", cave:false},
          {act:"tdoor", walk:true, r:[688,122,724,214], label:"Door", cave:false},
          {act:"tdoor", walk:true, r:[930,212,975,318], label:"Door", cave:false},
          {act:"tdoor", walk:true, r:[690,322,742,420], label:"Door", cave:false},
          {act:"tdoor", walk:true, r:[838,452,890,544], label:"Door", cave:false},
          {act:"tdoor", walk:true, r:[50,150,95,248], label:"Door", cave:false},
          {act:"tdoor", walk:true, r:[62,404,128,544], label:"Door", cave:false},
          {act:"note", msg:"The Tomato Dungeon! Every tomato stolen here fills the meter. When it's full, the tomato monsters get out!", r:[300,105,425,258], label:"Tomato Dungeon", cave:false}
         ],
   // tomato plants: [base x, base y, height] in the 1000-wide view; they regrow after being picked
   tomatoes:[[62,322,80],[614,212,64],[486,306,34],[746,505,82],[771,338,72]]},
 // the plate is the original Christmas grotto: Santa's sitting in it with his presents (click him: seasons.js grottoSanta)
 tunnel: {name:"Tunnel", img:"rooms_clean/tunnel.png", walk:V([[40,330],[260,320],[285,420],[750,430],[780,340],[960,330],[980,550],[20,550]]),
   exits:[{to:"cave", r:[95,165,265,320], label:"Cave", cave:true},
          {act:"santa", walk:true, r:[549,268,651,378], label:"Santa: a present every day at Christmas!", cave:false},
          {to:"corridor", edge:"right", at:58, label:"Corridor"}]},
 corridor: {name:"Corridor", img:"rooms_clean/corridor_treetop.png", walk:[[25,55],[80,55],[88,92],[18,92]],
   exits:[{to:"treetop", r:[495,130,595,180], label:"Tree Top"},
          {to:"boatdrop", r:[285,225,365,295], label:"Boat Drop"},
          {to:"paint", r:[610,155,720,218], label:"Rock Heights"},
          {to:"tunnel", edge:"left", at:62, label:"Tunnel"},
          {act:"chest", r:[398,236,512,315], label:"Treasure Chest", cave:false}],
   night:{exits:[{to:"treetop", r:[495,130,595,180], label:"Tree Top"},       // at night the Rock Heights sign leads to the night wall
          {to:"boatdrop", r:[285,225,365,295], label:"Boat Drop"},
          {to:"art", r:[610,155,720,218], label:"Rock Heights"},
          {to:"tunnel", edge:"left", at:62, label:"Tunnel"},
          {act:"chest", r:[398,236,512,315], label:"Treasure Chest", cave:false}]}},
 boatdrop: {name:"Boat Drop", img:"rooms_clean/boat_drop.png", walk:V([[620,440],[760,410],[950,405],[985,550],[500,550],[520,500]]),
   exits:[{to:"corridor", r:[640,336,736,438], label:"Corridor (cave)"},
          {to:"corridor", r:[835,318,965,440], label:"Corridor (cave)"},
          {to:"treetop", r:[700,150,950,240], r2:[835,40,990,150], label:"Tree Top (along the ledge)", cave:false}]},
 jungle: {name:"Jungle Falls", img:"rooms_clean/jungle_falls.png", walk:[[20,72],[95,72],[98,98],[15,98]],
   water:V([[0,272],[150,258],[330,275],[410,300],[395,355],[250,392],[0,392]]), fishAt:[22,60],
   exits:[{to:"town", r:[112,435,212,495], label:"Timber Town"},
          {act:"game", game:"busybee", r:[637,182,762,312], label:"BusyBeez (bees only!)"},
          {to:"lagoon", r:[533,283,610,360], label:"Lazy Lagoon"},
          {to:"jigsaw", r:[842,248,943,303], r2:[875,303,955,400], label:"Jigsaw Cavern"},
          {act:"fish", r:[620,38,778,178], label:"Today's Top Fishers: go fishing (ducks only!)", cave:false},
          {to:"toptree", edge:"top", at:22, label:"Moonlit Falls"}],
   tomatoes:[[768,446,70]]},
 jigsaw: {name:"Jigsaw Cavern", img:"rooms_clean/jigsaw_cavern_bare.png", fly:true, walk:[[12,68],[80,68],[88,98],[5,98]],
   exits:[{to:"jungle", r:[62,262,160,378], label:"Jungle Falls"},
          {to:"paint", r:[578,255,658,308], label:"Rock Heights"},
          {act:"jigwall", walk:true, board:true, r:[680,180,852,430], label:"The Jigsaw: put your piece in"}],
   night:{img:"rooms_clean/jigsaw_junction.png", label:true}},
 lagoon: {name:"Lazy Lagoon", img:"rooms_clean/lazy_lagoon.png", fly:true,
   walk:V([[110,330],[200,300],[330,290],[500,320],[520,345],[400,362],[360,420],[380,560],[20,560],[20,450],[90,420]]),
   water:V([[400,368],[530,348],[620,322],[780,312],[1000,320],[1000,470],[880,478],[820,520],[700,560],[420,560],[370,440]]), fishAt:[75,72],
   exits:[{to:"cave", r:[262,128,385,272], label:"Cave", cave:true},
          {to:"tomatocave", r:[100,178,190,215], r2:[118,213,172,300], label:"Tomato Cave (Danger!)"},
          {to:"town", r:[0,470,95,530], label:"Timber Town"},
          {act:"fish", r:[815,140,980,305], label:"Today's Top Fishers: go fishing (ducks only!)", cave:false},
          {act:"game", game:"hottomato", r:[318,298,392,345], label:"Hot Tomato: pass it on before it pops!", cave:false},
          {to:"jungle", edge:"right", at:60, label:"Jungle Falls"}]},
 treehouse: {name:"Treehouse", img:"rooms_clean/treehouse.png", walk:V([[30,340],[200,320],[380,292],[700,298],[790,330],[820,440],[850,530],[40,535]]),
   exits:[{to:"house", edge:"left", at:66, label:"House"},
          {to:"toptree", edge:"right", at:30, label:"Moonlit Falls"}]},
 toptree: {name:"Moonlit Falls", img:"rooms_clean/top_tree_left.png", label:true, fly:true, start:[74,90],
   walk:V([[500,490],[560,470],[640,470],[740,455],[760,420],[940,420],[990,470],[990,558],[480,558]]),
   exits:[{to:"treehouse", edge:"left", at:66, label:"Treehouse"},
          {to:"treetop", edge:"top", at:20, label:"Tree Top"},
          {to:"jungle", edge:"right", at:66, label:"Jungle Falls"}]},
 art: {name:"Rock Heights (night)", img:"rooms_clean/rock_heights_spiral_night.png", label:true, nightOnly:true, walk:[[12,58],[88,58],[95,97],[5,97]],
   exits:[{to:"corridor", r:[50,255,115,290], r2:[48,288,100,345], label:"Cave (to the Corridor)", cave:false},
          {to:"paint", r:[715,175,805,335], label:"Rock Heights (day)"},
          {to:"corridor", edge:"left", at:80, label:"Corridor"},
          {act:"note", msg:"The painting wall is in Rock Heights (day): paint the mural there with everyone!", r:[815,415,995,525], label:"Today's Top Players", cave:false}]},
 paint: {name:"Rock Heights", img:"rooms_clean/rock_heights_flower_outline.png", walk:[[12,58],[88,58],[95,97],[5,97]],
   exits:[{to:"corridor", r:[55,265,122,298], r2:[50,296,102,352], label:"Cave (to the Corridor)", cave:false},
          {to:"launchpad", r:[685,170,775,335], label:"Launch Pad"},
          {to:"jigsaw", edge:"left", at:80, label:"Jigsaw Cavern"},
          {act:"note", msg:"Pick up a paint pot and paint the mural with everyone! The best painters get a badge.", r:[815,415,995,530], label:"Today's Top Players"}]},
 launchpad: {name:"Launch Pad", img:"rooms_clean/launch_pad.png", walk:V([[170,305],[420,300],[560,282],[760,292],[820,340],[900,350],[960,400],[950,550],[60,550],[170,420]]),
   exits:[{act:"rocket", walk:true, r:[785,0,965,265], label:"Rocket: climb aboard when it's fuelled (Space Suit needed)"},
          {act:"game", game:"jet", r:[445,10,635,115], label:"Play Jet Mission"},
          {to:"paint", door:true, r:[15,295,170,445], label:"Rock Heights", cave:false}]},   // the stone doorway on the left
 moonbase: {name:"Moonbase Alfalfa", img:"rooms_clean/moonbase_alfalfa.png", walk:[[5,60],[95,60],[98,98],[2,98]],
   exits:[{to:"launchpad", r:[175,265,285,315], label:"Home (Launch Pad)"},
          {act:"game", game:"jet", r:[775,125,955,275], label:"Top Jetters: play Jet Mission"},
          {to:"alien", edge:"right", at:62, label:"Alien Planet"}]},
 alien: {name:"Alien Planet", img:"rooms_clean/alien_planet.png", walk:[[5,58],[95,58],[98,98],[2,98]],
   exits:[{to:"moonbase", r:[210,285,305,335], label:"Home (Moonbase)", cave:false},
          {act:"game", game:"busybee", r:[745,135,915,305], label:"Busy Bee (bees only!)"}]},
 hut: {name:"Friendship Hut", img:"rooms_clean/friendship_hut.png", walk:[[8,62],[60,62],[70,95],[5,95]],
   exits:[{to:"town", r:[0,355,150,470], label:"Timber Town (boardwalk)"}]},
 treetop: {name:"Tree Top", img:"rooms_clean/tree_top.png", label:true, walk:[[12,58],[88,58],[92,92],[8,92]],
   exits:[{to:"toptree", door:true, r:[128,245,190,359], label:"Moonlit Falls (through the tree)", cave:false},
          {act:"game", game:"conkers", r:[243,362,318,465], label:"Conkers", cave:false},
          {act:"game", game:"rps", r:[540,215,630,315], label:"Rock, Paper, Scissors", cave:false},
          // the trapdoor in the floor: its lid swings open when you point at it, and it drops you into the Corridor
          {to:"corridor", door:true, r:[450,348,573,412], label:"Corridor (trapdoor)", cave:false,
           hatch:[[1.3,19],[13,7],[42,2.3],[70,5.6],[91,17.8],[98,34],[94,62.5],[82,84.5],[70,96],[0.5,97],[2.1,58]]}]}
};
// Pepe the owl: cut-out sprite (assets/pepe/<plate>.png) and its box [x1,y1,x2,y2] in the view, per room plate.
// The owl was erased from these plates so the sprite can move; originals in experiments/rooms_clean_before_owl/.
window.PEPE = {"alien_planet": [793.2, 94.8, 842.2, 151.0], "alfs_shop": [864.1, 96.9, 913.0, 153.1],
 "bottom_tree": [30.2, 118.8, 101.6, 200.5],
 "buzz_market": [308.9, 27.1, 359.9, 85.9],
 "corridor": [238.5, 27.6, 289.6, 86.5],
 "disco": [890.6, 439.6, 939.6, 495.8],
 "friendship_hut": [530.7, 108.3, 579.7, 164.6],
 "garden_winter": [777.1, 66.1, 826.0, 122.4],
 "house": [941.7, 169.8, 990.6, 226.0],
 "jigsaw_junction": [618.8, 210.4, 667.7, 266.7],
 "launch_pad": [142.2, 88.0, 191.1, 144.3],
 "lazy_lagoon": [835.4, 100.5, 884.4, 156.8],
 "moonbase_alfalfa": [824.0, 89.1, 875.0, 147.9],
 "rock_heights_flower_outline": [918.2, 383.9, 967.2, 440.1],
 "timber_town": [166.1, 469.8, 215.1, 526.0],
 "treehouse": [823.4, 120.8, 872.4, 177.1],
 "tree_top": [609.2, 110.8, 660.7, 170.0],
 "tomato_cave": [172.4, 129.2, 221.4, 185.4],
 "garden_summer": [771.9, 64.1, 820.8, 120.3],
 "buzz_market_day": [312.0, 30.7, 360.9, 87.0],
 "jungle_falls": [162.0, 200.5, 210.9, 256.8],
 "jigsaw_cavern": [622.9, 215.6, 671.9, 271.9]};
// zones: floors that don't join (you can only walk within the one you're on); together they are the room's floor
for (const R of Object.values(ROOMS)) if (R.zones && !R.walk) R.walk = R.zones;
window.START_ROOM = "town";
