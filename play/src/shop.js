// Alf's Shop (inside the SHOP door in Buzz Market), as in the original: Alf behind his counter, shelves of seeds.
// Click a shelf and the wooden SEEDS panel opens: ◀ section ▶, a grid of seed pictures, the name, the price, BUY!
// Alf says something about each seed you pick. "Special" is this week's three seeds at 25% off; "Sell" lists your
// things and Alf makes his best offer: half the shop price for a seed, a third of its seed's price for something grown.
const SHOP_CATS = ["Costume","Decorative","Furniture","Food","Pets","Special","Sell"];
const shopIs = c => SHOP_CATS[shopCat]===c;
function specials(){ const all=Object.keys(ITEMS).filter(k=>ITEMS[k].kind==="seed"&&ITEMS[k].price).sort(), w=Math.floor(Date.now()/(7*864e5)), out=[];
  for(let i=0;out.length<3&&i<99;i++){ const id=all[(w*7+i*11)%all.length]; if(!out.includes(id)) out.push(id); } return out; }
const priceOf = id => shopIs("Special") ? Math.round(ITEMS[id].price*.75) : ITEMS[id].price;
function sellPrice(id){ const it=ITEMS[id]||{}; if(it.price) return Math.floor(it.price/2);
  const seed=Object.values(ITEMS).find(s=>s.yields&&s.yields.includes(id)); return seed&&seed.price ? Math.floor(seed.price/3) : 15; }
const inUse = id => state.wearing===id || state.hat===id || (state.pet&&(state.pet.id||state.pet)===id);
const shopList = () => shopIs("Sell") ? [...new Set(state.inv.map(x=>x.id))].filter(id=>ITEMS[id]) : shopIs("Special") ? specials() : shopSeeds();
const ALF_HI = ["Hello there! Click my shelves to see my seeds.", "Welcome to my shop! Fresh seeds, all grown by me.",
  "If only my mother were here to see how well the shop is doing... but she never leaves Timber Town!", "Seeds, seeds, lovely seeds!"];
let shopCat=0, shopRow=0, shopSel=null;
const shopSeeds = () => Object.keys(ITEMS).filter(k=>ITEMS[k].kind==="seed"&&ITEMS[k].price&&ITEMS[k].cat===SHOP_CATS[shopCat])
  .sort((a,b)=>SHOP_CATS[shopCat]==="Costume"||SHOP_CATS[shopCat]==="Decorative" ? ITEMS[a].img.localeCompare(ITEMS[b].img) : 0);   // same places as on the original shelf
function alfSay(t){ const b=$("alfsay"); b.querySelector("p").textContent=t; b.classList.remove("hidden"); b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
  clearTimeout(b._h); b._h=setTimeout(()=>b.classList.add("hidden"), 6500); }
function openShop(){ if(state.room!=="alfs_shop") return go("alfs_shop");
  closePanels(); $("shop").classList.remove("hidden"); renderShop(); }
function renderShop(){ const list=shopList(), sell=shopIs("Sell"), rows=Math.max(4,Math.ceil(list.length/3)); shopRow=Math.max(0,Math.min(shopRow,rows-4));
  $("shop").querySelector(".ss-cat span").textContent=SHOP_CATS[shopCat]; $("shop").querySelector(".ss-head").textContent=sell?"SELL":"SEEDS";
  $("shop").querySelector(".ss-buy").textContent=sell?"BEST OFFER: SELL!":"BUY!";
  const g=$("shop").querySelector(".ss-grid"); g.innerHTML="";
  for(let i=0;i<12;i++){ const id=list[shopRow*3+i], b=document.createElement("button"); b.className="ss-cell"+(id&&id===shopSel?" sel":"");
    if(id){ b.innerHTML=iconOf(id); b.title=ITEMS[id].name; b.onclick=()=>{ shopSel=id; renderShop(); if(sell) alfSay(inUse(id)&&invCount(id)<2 ? "You're using that one! Take it off first if you want to sell it." : `Hmm, a ${ITEMS[id].name}. I'll give you ${sellPrice(id)} orbs for it!`); else if(ITEMS[id].say) alfSay(ITEMS[id].say); }; } else b.disabled=true;
    g.appendChild(b); }
  const it=ITEMS[shopSel]; $("shop").querySelector(".ss-name").textContent=it?it.name:"";
  $("shop").querySelector(".ss-price span").textContent=!it?"":sell?"Sell for "+sellPrice(shopSel):priceOf(shopSel)+(shopIs("Special")?` (was ${it.price})`:"");
  $("shop").querySelector(".ss-grow").textContent=!it?(sell&&!list.length?"You have nothing to sell.":""):sell?`You have ${invCount(shopSel)}`:it.grow?"Grows in "+fmtTime(it.grow):"";
  const thumb=$("shop").querySelector(".ss-scroll i"); thumb.style.top=(rows>4?shopRow/(rows-4)*70:0)+"%"; }
const fmtTime = ms => ms<60000 ? Math.round(ms/1000)+" seconds" : ms===60000 ? "1 minute" : (ms/60000)+" minutes";
function shopCatStep(d){ shopCat=(shopCat+d+SHOP_CATS.length)%SHOP_CATS.length; shopRow=0; shopSel=null; renderShop(); }
function shopScroll(d){ shopRow+=d; renderShop(); }
function shopBuy(){ if(shopIs("Sell")) return shopSell(); const it=ITEMS[shopSel]; if(!it) return alfSay("Pick a seed from the shelf first, then click BUY!");
  const price=priceOf(shopSel); if(state.orbs<price) return alfSay("Oh dear, you need "+price+" orbs for that one. Play some games to earn more!");
  if(state.inv.length>=200) return toast("Inventory full (200)!");
  state.orbs-=price; state.inv.push({id:shopSel}); refreshHUD(); save(); toast("YOU BOUGHT A "+it.name.toUpperCase());
  alfSay(pick(["Thank you! Plant it in your garden and remember to water it!","A fine choice! Don't forget to water it.","Enjoy! Come back soon!"])); }
function enterShopRoom(on){ $("alfsay").classList.add("hidden"); if(!on) return;
  setTimeout(()=>{ if(state.room==="alfs_shop") alfSay(pick(ALF_HI)); }, 900); }
function shopSell(){ const id=shopSel; if(!id||!invCount(id)) return alfSay("Pick something of yours first, then click SELL!");
  if(inUse(id)&&invCount(id)<2) return alfSay("You're using that one! Take it off first if you want to sell it.");
  const i=state.inv.findIndex(x=>x.id===id); state.inv.splice(i,1); const o=sellPrice(id); state.orbs+=o; refreshHUD(); save();
  toast(`You sold a ${ITEMS[id].name} for ${o} orbs`); if(!invCount(id)) shopSel=null; renderShop(); alfSay(pick(["Pleasure doing business!","Thank you kindly! I'll find it a good home.","A fine deal for us both!"])); }
