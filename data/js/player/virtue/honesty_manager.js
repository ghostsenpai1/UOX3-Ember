// Automatic world maintenance. The current world is authoritative; no marker
// or separate serial database is needed. Existing uncollected items are counted.
let scanMode="", groundCount=0, boxes=new Set(), occupied=new Set(), champions=[], multis=[], busy=false;
function onScriptLoad()
{
	RefreshHonestyWorld();
}
function LoadHonestyConfig()
{
	let file=new UOXCFile(), opened=false, text="";
	try
	{
		file.Open("honesty.json","r","virtues",true);
		if(file.Length()<0) throw new Error("Unable to open Honesty configuration");
		opened=true;
		while(!file.EOF())
		{
			const line=file.ReadUntil("\n");
			if(line!=null) text+=line;
		}
		const cfg=JSON.parse(text.replace(/^\uFEFF/,"").replace(/\u00FF/g,"").replace(/\u00A0/g," ").trim());
		const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
		if(!cfg.bounds || !integer(cfg.bounds.width,1,32767) || !integer(cfg.bounds.height,1,32767) ||
			!integer(cfg.attemptsPerItem,1,1000) || !integer(cfg.houseBuffer,0,30) || !integer(cfg.championBuffer,0,200) ||
			!Array.isArray(cfg.lootCategories) || !cfg.lootCategories.length ||
			cfg.lootCategories.some(c=>!["WEAPON","RANGED","ARMOR","SHIELD"].includes(c)) || !cfg.magicProperties ||
			!integer(cfg.magicProperties.minCount,0,5) || !integer(cfg.magicProperties.maxCount,cfg.magicProperties.minCount,5) ||
			!integer(cfg.magicProperties.minIntensity,1,100) || !integer(cfg.magicProperties.maxIntensity,cfg.magicProperties.minIntensity,100) ||
			!Array.isArray(cfg.boxes) || !cfg.boxes.length ||
			cfg.boxes.some(b=>!b || typeof b.town!=="string" || !b.town || typeof b.section!=="string" || !b.section ||
				!integer(b.x,0,cfg.bounds.width-1) || !integer(b.y,0,cfg.bounds.height-1) || !integer(b.z,-127,127)))
			throw new Error("Invalid Honesty configuration");
		return cfg;
	}
	catch(e) { Console.Log("[Honesty] "+e); return null; }
	finally { if(opened) file.Close(); }
}
function RefreshHonestyWorld()
{
	if(busy || !TriggerEvent(8020,"Virtue_Enabled",7)) return;
	busy=true;
	try
	{
		const cfg=LoadHonestyConfig();
		if(!cfg) return;
		const worlds=[0,1].filter(w=>IsValidMapLocation(0,0,w));
		if(!worlds.length) return;
		const enabled=worlds.filter(w=>GetServerSetting(w===0?"HonestyFeluccaGeneration":"HonestyTrammelGeneration"));
		const limit=Number(GetServerSetting("HonestyMaxGeneration"))||0;
		groundCount=0; boxes=new Set(); occupied=new Set(); champions=[]; multis=[];
		scanMode="items";
		IterateOver("ITEM");
		scanMode="";
		if(GetServerSetting("HonestyAutoPlaceBoxes")) PlaceBoxes(cfg,worlds);
		if(!enabled.length || groundCount>=limit) return;
		scanMode="multis";
		IterateOver("MULTI");
		scanMode="";
		let created=0, misses=0;
		const missing=limit-groundCount;
		for(let i=0;i<missing;i++)
		{
			const world=enabled[RandomNumber(0,enabled.length-1)];
			const spot=FindSpot(cfg,world);
			if(!spot || !CreateLostEquipment(cfg,world,spot))
			{
				// Bounded work if no suitable locations or item definitions exist.
				if(++misses>=20) break;
				continue;
			}
			created++; misses=0;
		}
		if(created || missing) Console.Log("[Honesty] Generated "+created+" of "+missing+" needed lost items.");
	}
	catch(e) { Console.Log("[Honesty] World refresh failed: "+e); }
	finally { scanMode=""; busy=false; }
}
function onIterate(obj)
{
	if(!ValidateObject(obj) || obj.instanceID!==0 || obj.worldnumber>1) return false;
	if(scanMode==="multis")
	{
		const nw=String(obj.GetMultiCorner(0)).split(",").map(Number);
		const se=String(obj.GetMultiCorner(3)).split(",").map(Number);
		if(nw.length===2 && se.length===2 && nw.concat(se).every(Number.isFinite))
			multis.push([obj.worldnumber,nw[0],nw[1],se[0],se[1]]);
	}
	else if(scanMode==="items")
	{
		if(ValidateObject(obj.container) || obj.isItemHeld) return false;
		if(Number(obj.GetTag("HonestyQuest"))===1 && Number(obj.GetTag("HonestyExpire"))===0) { groundCount++; occupied.add(BoxKey(obj.worldnumber,obj.x,obj.y)); }
		if(Number(obj.GetTag("LostTownBox"))===1 && obj.HasScriptTrigger(8028))
			boxes.add(BoxKey(obj.worldnumber,obj.x,obj.y));
		if(obj.HasScriptTrigger(7500)) champions.push([obj.worldnumber,obj.x,obj.y]);
	}
	return false;
}
function BoxKey(world,x,y) { return world+":"+x+":"+y; }
function PlaceBoxes(cfg,worlds)
{
	for(const world of worlds)
		for(const b of cfg.boxes)
		{
			const key=BoxKey(world,b.x,b.y);
			if(boxes.has(key) || !IsValidMapLocation(b.x,b.y,world)) continue;
			const region=GetTownRegionFromXY(b.x,b.y,world,0);
			if(!region || NormalizeTown(region.name)!==NormalizeTown(b.town))
			{
				Console.Log("[Honesty] Skipped box outside "+b.town+" on facet "+world);
				continue;
			}
			const box=CreateDFNItem(null,null,b.section,1,"ITEM",false,0,world,0);
			if(!ValidateObject(box)) continue;
			box.SetTag("HonestyTownBox",b.town);
			box.SetTag("LostTownBox",1);
			box.movable=2; box.decayable=false;
			box.SetLocation(b.x,b.y,b.z,world,0); box.Refresh();
			boxes.add(key);
		}
}
function NormalizeTown(name)
{
	return String(name||"").toLowerCase().replace(/^the town of /,"").replace(/^new magincia$/,"magincia");
}
function FindSpot(cfg,world)
{
	for(let attempt=0;attempt<cfg.attemptsPerItem;attempt++)
	{
		const x=RandomNumber(0,cfg.bounds.width-1), y=RandomNumber(0,cfg.bounds.height-1);
		if(!IsValidMapLocation(x,y,world) || occupied.has(BoxKey(world,x,y))) continue;
		const region=GetTownRegionFromXY(x,y,world,0);
		if(region && (region.isGuarded || region.isSafeZone || region.isDungeon || /^the town of /i.test(region.name) ||
			cfg.boxes.some(b=>NormalizeTown(region.name)===NormalizeTown(b.town)))) continue;
		if(champions.some(c=>c[0]===world && Math.max(Math.abs(c[1]-x),Math.abs(c[2]-y))<=cfg.championBuffer)) continue;
		if(multis.some(m=>m[0]===world && x>=m[1]-cfg.houseBuffer && y>=m[2]-cfg.houseBuffer &&
			x<=m[3]+cfg.houseBuffer && y<=m[4]+cfg.houseBuffer)) continue;
		const z=GetMapElevation(x,y,world);
		const tile=GetTileIDAtMapCoord(x,y,world);
		if(tile===null || z===-128 || z===127 ||
			DoesMapBlock(x,y,z,world,true,false,true,true) || CheckStaticFlag(x,y,z,world,7) ||
			CheckStaticFlag(x,y,z,world,20) || CheckStaticFlag(x,y,z,world,28) || DoesStaticBlock(x,y,z,world,true) ||
			DoesDynamicBlock(x,y,z,world,0,true,false,true,false) || IsInBuilding(x,y,z,world,0,false)) continue;
		return [x,y,z];
	}
	return null;
}
function CreateLostEquipment(cfg,world,spot)
{
	const category=cfg.lootCategories[RandomNumber(0,cfg.lootCategories.length-1)];
	const base=TriggerEvent(3307,"AosWeightedBase",category);
	if(!base || !base.section) return false;
	const item=CreateDFNItem(null,null,base.section,1,"ITEM",false,0,world,0);
	if(!ValidateObject(item)) return false;
	try
	{
		const magic=cfg.magicProperties;
		if(TriggerEvent(3307,"IsAosLootEra"))
			TriggerEvent(3307,"AosApplyProperties",item,base.category,[0,0,magic.minCount,magic.maxCount,magic.minIntensity,magic.maxIntensity],0,false);
		item.AddScriptTrigger(8027);
		const town=cfg.boxes[RandomNumber(0,cfg.boxes.length-1)].town;
		// Owner selection is deferred until pickup, so a full vendor scan is not needed per spawn.
		TriggerEvent(8027,"Honesty_OnLostItemCreated",item,town,"");
		if(Number(item.GetTag("HonestyQuest"))!==1) { item.Delete(); return false; }
		item.movable=1; item.decayable=false;
		item.SetLocation(spot[0],spot[1],spot[2],world,0); item.Refresh();
		occupied.add(BoxKey(world,spot[0],spot[1]));
		return true;
	}
	catch(e) { if(ValidateObject(item)) item.Delete(); Console.Log("[Honesty] "+e); return false; }
}
