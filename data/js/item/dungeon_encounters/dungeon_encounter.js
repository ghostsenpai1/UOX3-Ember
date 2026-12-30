// Original Ember dungeon encounter catalogue. Room locations are set by linking native item spawners.
const dungeonConfig = {
	minimumEra: "aos",
	worlds: [3], // Malas; administrators may add their own facets.
	// Original challenge layout around Ember's existing Malas travel destination.
	// Search nearby walkable tiles rather than assuming the client map is unchanged.
	placement: { key: "malas_vault", anchor: [433,331,-2,3,0], searchRadius: 12,
		roomSearchRadius: 48, roomElevationTolerance: 12, roomSpacing: 24,
		roomOffsets: [[-40,-5],[0,-45],[40,-5],[0,45]] },
	modernEra: "se", // Enhanced mechanics, not a different boss or artifact catalogue.
	aosRules: { puzzleStages: [3], puzzleLength: 3, puzzleSeconds: 45, trapDamage: [8,14], trapIntervalMs: 9000 },
	modernRules: { puzzleStages: [0,1,2,3], puzzleLength: 5, puzzleSeconds: 35, trapDamage: [12,22], trapIntervalMs: 6000 },
	leverCount: 3,
	trapRadius: 2,
	puzzleRetrySeconds: 5,
	stages: [
		{ name: "The Stone Ward", creatures: ["stonegargoyle", "gargoyledestroyer"], baseCount: 2, maxCount: 5 },
		{ name: "The Hollow Guard", creatures: ["boneknight", "lichlord"], baseCount: 2, maxCount: 5 },
		{ name: "The Ash Court", creatures: ["daemon", "balron"], baseCount: 1, maxCount: 3 },
		{ name: "The Last Sentinel", creatures: ["skeletaldragon"], baseCount: 1, maxCount: 1 }
	],
	playersPerExtraCreature: 4,
	roomRadius: 24,
	leashRadius: 40,
	maxStageDistance: 256,
	encounterMinutes: 75,
	cooldownMinutes: 10,
	transitionSeconds: 5,
	tickMs: 3000,
	minimumRewardDamage: 100,
	contributionMinutes: 30,
	maxContributors: 128,
	maxArtifactRecipients: 3,
	artifactChancePercent: 15,
	rewards: [
		{ section: "ember_vault_blade", weight: 3, era: "aos" },
		{ section: "ember_vault_shield", weight: 3, era: "aos" },
		{ section: "ember_vault_collar", weight: 4, era: "aos" }
	],
	completionGold: 1500
};
const dungeonScript = 7514;
const controllerSection = "ember_dungeon_controller";
const spawnerSection = "ember_dungeon_stage_spawner";
const stateTag = "DungeonEncounterState";
const linksTag = "DungeonEncounterLinks";
const fixturesTag = "DungeonEncounterFixtures";
const fixtureSections = { gate:"ember_dungeon_ward_door", exit:"ember_dungeon_ward_exit", trap:"ember_dungeon_ward_trap", clue:"ember_dungeon_ward_clue", lever:"ember_dungeon_ward_lever" };
let recoveryItems = null, recoveryMembers = null;

function DungeonEnabled()
{
	return GetServerSetting("DoomSystemEnabled") && (GetServerSetting("DoomAllowAllEras") ||
		EraStringToNum(GetServerSetting("CoreShardEra")) >= EraStringToNum(dungeonConfig.minimumEra));
}
function IsController(item)
{
	return ValidateObject(item) && item.isItem && String(item.sectionID).toLowerCase() === controllerSection &&
		item.HasScriptTrigger(dungeonScript);
}
function IsStageSpawner(item)
{
	return ValidateObject(item) && item.isItem && item.isSpawner && String(item.sectionID).toLowerCase() === spawnerSection &&
		item.HasScriptTrigger(dungeonScript) && (item.type === 62 || item.type === 69);
}
function GetData(item,key,fallback)
{
	try { return JSON.parse(String(item.GetTag(key) || "")); } catch(e) { return fallback; }
}
function State(controller) { return GetData(controller,stateTag,null); }
function SaveState(controller,state) { controller.SetTag(stateTag,JSON.stringify(state)); }
function Links(controller)
{
	const links = GetData(controller,linksTag,[]);
	return Array.isArray(links) ? links : [];
}
function Available(controller)
{
	return DungeonEnabled() && IsController(controller) && !ValidateObject(controller.container) &&
		dungeonConfig.worlds.includes(controller.worldnumber) && dungeonConfig.stages.length > 0;
}
function SameInstance(a,b)
{
	return a.worldnumber === b.worldnumber && a.instanceID === b.instanceID;
}
function PlayerEligible(player)
{
	return ValidateObject(player) && player.isChar && !player.npc && !player.dead && player.online && player.socket &&
		!player.isGM && !player.isCounselor;
}
function NearController(player,controller)
{
	return IsController(controller) && ValidateObject(player) && !ValidateObject(controller.container) &&
		!player.dead && player.socket && SameInstance(player,controller) && player.InRange(controller,3) && player.CanSee(controller);
}
function IsAdmin(player)
{
	return ValidateObject(player) && player.isGM && player.socket;
}
function LinkedSpawner(controller,index)
{
	const id = Number(Links(controller)[index]) || 0;
	const spawner = id ? CalcItemFromSer(id) : null;
	if(!IsStageSpawner(spawner) || ValidateObject(spawner.container) || !SameInstance(controller,spawner) ||
		!controller.InRange(spawner,dungeonConfig.maxStageDistance) || Number(spawner.GetTag("DungeonController")) !== controller.serial ||
		Number(spawner.GetTag("DungeonStage")) !== index + 1) return null;
	return spawner;
}
function AllLinked(controller)
{
	const links = Links(controller);
	return dungeonConfig.stages.every((_,i)=>!!LinkedSpawner(controller,i)) &&
		new Set(links.slice(0,dungeonConfig.stages.length)).size === dungeonConfig.stages.length;
}
function Anchor(item) { return [item.x,item.y,item.z,item.worldnumber,item.instanceID]; }
function AnchorMatches(item,anchor)
{
	return Array.isArray(anchor) && Anchor(item).every((v,i)=>v===anchor[i]);
}
function DisableNativeRespawn(spawner)
{
	if(IsStageSpawner(spawner) && spawner.amount !== 0) spawner.amount = 0;
}
function onCreateDFN(item,objType)
{
	if(IsStageSpawner(item)) DisableNativeRespawn(item);
}
function onTooltip(item)
{
	if(IsStageSpawner(item)) return "Script-controlled NPC spawner";
	if(IsFixture(item)) return FixtureTooltip(item);
	if(!IsController(item)) return "";
	const state=State(item);
	if(!Available(item)) return "Encounter unavailable";
	if(state && state.phase !== "idle") return "Stage "+(state.stage+1)+" / "+dungeonConfig.stages.length;
	if(state && state.cooldown > Date.now()) return "Cooling down";
	return AllLinked(item) ? "Ready for challengers" : "Awaiting room spawner setup";
}
function ShowAdminMenu(player,controller)
{
	const state=State(controller), active=state && state.phase!=="idle";
	const gump=new Gump();
	gump.AddPage(0);
	gump.AddBackground(0,0,475,205+dungeonConfig.stages.length*32,5054);
	gump.AddText(20,18,1152,"Ember dungeon encounter");
	gump.AddText(20,43,1152,active ? "Active stage "+(state.stage+1) : Available(controller) ? "Idle" : "Disabled or wrong era/facet");
	for(let i=0;i<dungeonConfig.stages.length;i++)
	{
		const y=75+i*32, spawner=LinkedSpawner(controller,i);
		if(!active) gump.AddButton(20,y,4005,4007,1,0,10+i);
		gump.AddText(55,y,1152,(i+1)+". "+dungeonConfig.stages[i].name+" - "+(spawner?(RoomFixtures(controller,i)?"Ready":"Spawner linked"):"Link spawner"));
	}
	const y=83+dungeonConfig.stages.length*32;
	gump.AddButton(20,y,4017,4018,1,0,1);
	gump.AddText(55,y,1152,"Reset / stop");
	if(!active) gump.AddButton(20,y+30,4005,4007,1,0,2);
	gump.AddText(55,y+30,1152,"Install / repair room fixtures");
	player.SetTempTag("DungeonAdminController",String(controller.serial));
	player.SetTempTag("DungeonAdminUntil",String(Date.now()+60000));
	gump.Send(player.socket); gump.Free();
}
function onUseChecked(player,item)
{
	if(!ValidateObject(player)) return false;
	if(IsFixture(item)) return UseFixture(player,item);
	if(IsStageSpawner(item))
	{
		if(IsAdmin(player)) player.SysMessage("Link this controlled item spawner from the encounter controller.");
		return false;
	}
	if(!NearController(player,item)) return false;
	if(IsAdmin(player)) { ShowAdminMenu(player,item); return false; }
	if(!PlayerEligible(player) || !Available(item)) { player.SysMessage("This encounter is unavailable."); return false; }
	if(!AllLinked(item) || !AllFixtures(item)) { player.SysMessage("The encounter has not been configured yet."); return false; }
	const state=State(item);
	if(state && state.phase!=="idle")
	{
		const stage=dungeonConfig.stages[state.stage];
		player.SysMessage(stage ? "Current stage: "+stage.name : "The encounter is resolving.");
		return false;
	}
	if(state && state.cooldown>Date.now()) { player.SysMessage("The encounter is resting. Try again later."); return false; }
	BeginEncounter(item);
	player.SysMessage("The trial has begun. Find the first ward.");
	return false;
}
function onUseUnChecked(player,item)
{
	// The normal item checks may reject ghosts; the return door must remain usable.
	if(ValidateObject(player) && player.dead && IsFixture(item) && FixtureRole(item)==="exit") return UseFixture(player,item);
	return true;
}
function onGumpPress(socket,button)
{
	const player=socket.currentChar;
	if(!IsAdmin(player)) return;
	const controller=CalcItemFromSer(Number(player.GetTempTag("DungeonAdminController"))||0);
	const until=Number(player.GetTempTag("DungeonAdminUntil"))||0;
	player.SetTempTag("DungeonAdminController",null); player.SetTempTag("DungeonAdminUntil",null);
	if(until<Date.now() || !NearController(player,controller)) return;
	if(button===1) { ResetEncounter(controller,"The encounter has been reset.",false); ShowAdminMenu(player,controller); return; }
	if(button===2)
	{
		if(!State(controller) || State(controller).phase==="idle")
			player.SysMessage(EnsureFacilities(controller)?"All room fixtures are ready.":"Some fixtures could not be placed. Check the room locations.");
		ShowAdminMenu(player,controller); return;
	}
	const index=button-10, state=State(controller);
	if(index<0 || index>=dungeonConfig.stages.length || (state && state.phase!=="idle")) return;
	player.SetTempTag("DungeonLinkController",String(controller.serial));
	player.SetTempTag("DungeonLinkStage",index+1);
	player.SetTempTag("DungeonLinkUntil",String(Date.now()+60000));
	socket.CustomTarget(0,"Target an ember_dungeon_stage_spawner to link to this stage.");
}
function onCallback0(socket,target)
{
	const player=socket.currentChar;
	if(!IsAdmin(player)) return;
	const controller=CalcItemFromSer(Number(player.GetTempTag("DungeonLinkController"))||0);
	const index=(Number(player.GetTempTag("DungeonLinkStage"))||0)-1;
	const until=Number(player.GetTempTag("DungeonLinkUntil"))||0;
	for(const key of ["DungeonLinkController","DungeonLinkStage","DungeonLinkUntil"]) player.SetTempTag(key,null);
	if(socket.GetByte(11)===255 || until<Date.now() || !IsController(controller) || index<0 || index>=dungeonConfig.stages.length) return;
	const state=State(controller);
	if(state && state.phase!=="idle") return;
	if(!IsStageSpawner(target) || ValidateObject(target.container) || !SameInstance(controller,target) ||
		!controller.InRange(target,dungeonConfig.maxStageDistance) || !SameInstance(player,target) || !player.InRange(target,12))
	{
		player.SysMessage("Select a dedicated dungeon spawner on this facet, within the configured room distance."); return;
	}
	const owner=Number(target.GetTag("DungeonController"))||0;
	const links=Links(controller);
	if((owner && owner!==controller.serial && IsController(CalcItemFromSer(owner))) || links.some((id,i)=>i!==index && Number(id)===target.serial))
	{
		player.SysMessage("That spawner is already linked to an encounter stage."); return;
	}
	const oldSerial=Number(links[index])||0;
	const old=oldSerial?CalcItemFromSer(oldSerial):null;
	if(oldSerial && oldSerial!==target.serial) RemoveRoomFixtures(controller,index);
	if(IsStageSpawner(old) && old.serial!==target.serial && Number(old.GetTag("DungeonController"))===controller.serial)
	{ old.SetTag("DungeonController",null); old.SetTag("DungeonStage",null); DisableNativeRespawn(old); }
	DisableNativeRespawn(target);
	target.SetTag("DungeonController",String(controller.serial)); target.SetTag("DungeonStage",index+1);
	links[index]=target.serial;
	controller.SetTag(linksTag,JSON.stringify(links));
	player.SysMessage("Linked "+dungeonConfig.stages[index].name+".");
}
function IsNearbyParticipant(source,player)
{
	if(!PlayerEligible(player) || !SameInstance(source,player)) return false;
	const controller=CalcItemFromSer(Number(source.GetTag("DungeonController"))||0);
	const state=IsController(controller)?State(controller):null;
	return !!(state && Array.isArray(state.admitted) && state.admitted.includes(player.serial));
}
function NearbyCount(spawner)
{
	return AreaCharacterFunction("IsNearbyParticipant",spawner,dungeonConfig.roomRadius,null);
}
function BeginEncounter(controller)
{
	const now=Date.now();
	const state={ phase:"prepare", stage:0, run:String(now)+"-"+RandomNumber(1,1000000), members:[], credit:{}, stageDamage:0,
		deadline:now+dungeonConfig.encounterMinutes*60000, readyAt:now, anchor:Anchor(controller),
		rooms:dungeonConfig.stages.map((_,i)=>Anchor(LinkedSpawner(controller,i))),
		fixtureRoster:FixtureRoster(controller), modern:UsesModernRules(), puzzle:null, admitted:[] };
	SaveState(controller,state);
	SyncFacilities(controller,state);
	controller.KillJSTimer(1,dungeonScript); controller.StartTimer(1000,1,dungeonScript);
}
function ValidActive(controller,state)
{
	return Available(controller) && state && state.phase!=="idle" && AnchorMatches(controller,state.anchor) &&
		state.deadline>Date.now() && Number.isInteger(state.stage) && state.stage>=0 && state.stage<dungeonConfig.stages.length &&
		AllLinked(controller) && AllFixtures(controller) && state.fixtureRoster===FixtureRoster(controller) &&
		dungeonConfig.stages.every((_,i)=>AnchorMatches(LinkedSpawner(controller,i),state.rooms && state.rooms[i]));
}
function OwnedMember(controller,state,npc)
{
	return ValidateObject(npc) && npc.isChar && npc.npc && Number(npc.GetTag("DungeonEncounterController"))===controller.serial &&
		String(npc.GetTag("DungeonEncounterRun"))===state.run;
}
function DeleteMember(controller,state,serial)
{
	const npc=CalcCharFromSer(Number(serial));
	if(!OwnedMember(controller,state,npc)) return;
	if(ValidateObject(npc.owner))
	{
		npc.SetTag("DungeonEncounterController",null); npc.SetTag("DungeonEncounterRun",null); npc.RemoveScriptTrigger(dungeonScript);
	}
	else if(!npc.dead) npc.Delete();
}
function ResetEncounter(controller,message,cooldown)
{
	if(!IsController(controller)) return;
	const state=State(controller), members=state && Array.isArray(state.members)?state.members:[];
	const until=cooldown?Date.now()+dungeonConfig.cooldownMinutes*60000:0;
	// Disable progression before deleting members, so deletion can never count as victory.
	SaveState(controller,{phase:"idle",cooldown:until});
	SyncFacilities(controller,null);
	controller.KillJSTimer(1,dungeonScript);
	if(state) for(const serial of members) DeleteMember(controller,state,serial);
	for(let i=0;i<dungeonConfig.stages.length;i++) { const spawner=LinkedSpawner(controller,i); if(spawner) DisableNativeRespawn(spawner); }
	if(message) controller.TextMessage(message);
}
function SpawnStage(controller,state,spawner,players)
{
	const stage=dungeonConfig.stages[state.stage];
	const count=Math.min(stage.maxCount,stage.baseCount+Math.floor(Math.max(0,players-1)/dungeonConfig.playersPerExtraCreature));
	DisableNativeRespawn(spawner);
	spawner.sectionalist=false;
	state.phase="starting"; state.members=[]; state.stageDamage=0;
	SaveState(controller,state);
	for(let i=0;i<count;i++)
	{
		spawner.spawnsection=stage.creatures[i%stage.creatures.length];
		const npc=SpawnNPCFromSpawner(spawner);
		if(!ValidateObject(npc) || npc.dead || !SameInstance(npc,spawner) || !npc.InRange(spawner,dungeonConfig.leashRadius))
		{
			if(ValidateObject(npc) && !npc.dead) npc.Delete();
			ResetEncounter(controller,"The room could not be spawned. Contact an administrator.",true); return;
		}
		npc.SetTag("DungeonEncounterController",String(controller.serial));
		npc.SetTag("DungeonEncounterRun",state.run);
		npc.SetTag("DungeonEncounterStage",state.stage+1);
		npc.skillToTame=0x7FFF; // Existing taming script's untameable sentinel.
		npc.AddScriptTrigger(dungeonScript);
		state.members.push(npc.serial);
		SaveState(controller,state);
	}
	state.phase="active"; SaveState(controller,state);
	spawner.TextMessage(stage.name+" has awakened.");
}
function RecordDungeonDamage(attacker,victim,amount)
{
	if(!ValidateObject(attacker) || !ValidateObject(victim) || amount<=0) return;
	const controller=CalcItemFromSer(Number(victim.GetTag("DungeonEncounterController"))||0);
	if(!IsController(controller)) return;
	const state=State(controller);
	if(!ValidActive(controller,state) || state.phase!=="active" || !OwnedMember(controller,state,victim) ||
		!state.members.includes(victim.serial) || ValidateObject(victim.owner)) return;
	const player=attacker.npc?attacker.owner:attacker;
	const spawner=LinkedSpawner(controller,state.stage);
	if(!PlayerEligible(player) || !Array.isArray(state.admitted) || !state.admitted.includes(player.serial) || !spawner || !SameInstance(player,spawner) || !player.InRange(spawner,dungeonConfig.leashRadius)) return;
	const now=Date.now(), key=String(player.serial);
	const rows=Object.entries(state.credit||{}).filter(entry=>now-entry[1][1]<=dungeonConfig.contributionMinutes*60000);
	rows.sort((a,b)=>b[1][0]-a[1][0]);
	state.credit=Object.fromEntries(rows.slice(0,dungeonConfig.maxContributors));
	if(!state.credit[key] && Object.keys(state.credit).length>=dungeonConfig.maxContributors) return;
	const old=state.credit[key]||[0,now];
	state.credit[key]=[old[0]+amount,now];
	state.stageDamage+=amount;
	SaveState(controller,state);
}
function WeightedReward()
{
	const era=EraStringToNum(GetServerSetting("CoreShardEra"));
	const pool=dungeonConfig.rewards.filter(r=>r.weight>0 && era>=EraStringToNum(r.era));
	let total=pool.reduce((sum,r)=>sum+r.weight,0);
	if(!total) return null;
	let roll=RandomNumber(1,total);
	for(const reward of pool) { roll-=reward.weight; if(roll<=0) return reward.section; }
	return null;
}
function CompleteEncounter(controller,state,spawner)
{
	const now=Date.now();
	const recipients=Object.entries(state.credit||{}).filter(entry=>entry[1][0]>=dungeonConfig.minimumRewardDamage &&
		now-entry[1][1]<=dungeonConfig.contributionMinutes*60000).map(entry=>[CalcCharFromSer(Number(entry[0])),entry[1][0]])
		.filter(entry=>PlayerEligible(entry[0]) && SameInstance(entry[0],spawner) && entry[0].InRange(spawner,dungeonConfig.leashRadius));
	// Complete and close the run before creating any rewards.
	ResetEncounter(controller,"The challenge is complete.",true);
	let rewarded=0;
	const pool=recipients.slice();
	for(const [player] of recipients)
	{
		if(dungeonConfig.completionGold>0 && ValidateObject(player.pack) && player.pack.totalItemCount<player.pack.maxItems)
			CreateDFNItem(player.socket,player,"0x0EED",dungeonConfig.completionGold,"ITEM",true);
	}
	while(pool.length && rewarded<dungeonConfig.maxArtifactRecipients)
	{
		let weight=pool.reduce((sum,entry)=>sum+entry[1],0);
		let roll=RandomNumber(1,Math.max(1,Math.min(weight,2147483647))), index=0;
		for(;index<pool.length-1;index++) { roll-=pool[index][1]; if(roll<=0) break; }
		const player=pool.splice(index,1)[0][0];
		if(RandomNumber(1,100)>dungeonConfig.artifactChancePercent || !ValidateObject(player.pack) ||
			player.pack.totalItemCount>=player.pack.maxItems) continue;
		const section=WeightedReward();
		if(!section) continue;
		const reward=CreateDFNItem(player.socket,player,section,1,"ITEM",true);
		if(ValidateObject(reward)) { rewarded++; player.SysMessage("You have earned a vault artifact."); }
	}
}
function DungeonDeath(npc)
{
	if(!ValidateObject(npc) || !npc.GetTag("DungeonEncounterController")) return;
	const controller=CalcItemFromSer(Number(npc.GetTag("DungeonEncounterController"))||0);
	if(!IsController(controller)) return;
	const state=State(controller);
	if(!ValidActive(controller,state) || state.phase!=="active" || !OwnedMember(controller,state,npc) ||
		!state.members.includes(npc.serial) || ValidateObject(npc.owner)) return;
	state.members=state.members.filter(id=>id!==npc.serial);
	SaveState(controller,state);
	if(state.members.length) return;
	if(state.stageDamage<=0) { ResetEncounter(controller,"The trial ended without a credited victory.",true); return; }
	const spawner=LinkedSpawner(controller,state.stage);
	if(state.stage+1>=dungeonConfig.stages.length) { CompleteEncounter(controller,state,spawner); return; }
	state.stage++; state.phase="prepare"; state.stageDamage=0; state.puzzle=null; state.admitted=[]; state.readyAt=Date.now()+dungeonConfig.transitionSeconds*1000;
	SaveState(controller,state);
	SyncFacilities(controller,state);
	spawner.TextMessage("The next ward is unlocked.");
}
function onDeath(npc,corpse)
{
	DungeonDeath(npc);
	return false;
}
function onTimer(controller,id)
{
	if(!IsController(controller)) return;
	if(id===2) { SyncFacilities(controller,State(controller)); return; }
	if(id!==1) return;
	const state=State(controller);
	if(!state || state.phase==="idle") return;
	if(!ValidActive(controller,state)) { ResetEncounter(controller,"The trial has ended.",true); return; }
	const spawner=LinkedSpawner(controller,state.stage);
	if(state.phase==="prepare" && state.readyAt<=Date.now())
	{
		const count=NearbyCount(spawner);
		if(count>0)
		{
			if(Rules(state).puzzleStages.includes(state.stage)) StartPuzzle(controller,state,spawner);
			else SpawnStage(controller,state,spawner,count);
		}
	}
	else if(state.phase==="puzzle")
	{
		if(state.puzzle && state.puzzle.solved) { const count=NearbyCount(spawner); if(count>0) SpawnStage(controller,state,spawner,count); }
		else if(!state.puzzle || Date.now()>=state.puzzle.expires) StartPuzzle(controller,state,spawner);
	}
	else if(state.phase==="active")
	{
		for(const serial of state.members)
		{
			const npc=CalcCharFromSer(serial);
			if(!OwnedMember(controller,state,npc) || npc.dead || ValidateObject(npc.owner) || Number(npc.spawnSerial)!==spawner.serial)
			{ ResetEncounter(controller,"A room member was lost. The trial has been reset.",true); return; }
			if(!SameInstance(npc,spawner) || !npc.InRange(spawner,dungeonConfig.leashRadius))
				npc.SetLocation(spawner.x,spawner.y,spawner.z,spawner.worldnumber,spawner.instanceID);
		}
	}
	else if(state.phase!=="prepare") { ResetEncounter(controller,"An interrupted wave was reset.",true); return; }
	const next=State(controller);
	if(next && next.phase!=="idle")
	{
		SyncFacilities(controller,next);
		if(next.phase==="active" || next.phase==="puzzle") TickTrap(controller,next);
		controller.StartTimer(dungeonConfig.tickMs,1,dungeonScript);
	}
}
function onScriptLoad()
{
	recoveryItems=[]; recoveryMembers=[];
	IterateOver("ITEM"); IterateOver("CHARACTER");
	const items=recoveryItems, members=recoveryMembers; recoveryItems=null; recoveryMembers=null;
	for(const serial of items)
	{
		const item=CalcItemFromSer(serial);
		if(IsStageSpawner(item)) { DisableNativeRespawn(item); continue; }
		if(!IsController(item)) continue;
		const state=State(item);
		item.KillJSTimer(1,dungeonScript);
		item.KillJSTimer(2,dungeonScript);
		if(!state || state.phase==="idle") { SyncFacilities(item,null); continue; }
		if(!ValidActive(item,state) || state.phase==="starting") ResetEncounter(item,"",true);
		else { SyncFacilities(item,state); item.StartTimer(1000,1,dungeonScript); }
	}
	for(const serial of members)
	{
		const npc=CalcCharFromSer(serial);
		if(!ValidateObject(npc) || npc.dead) continue;
		const controller=CalcItemFromSer(Number(npc.GetTag("DungeonEncounterController"))||0);
		const state=IsController(controller)?State(controller):null;
		if(state && state.phase==="active" && OwnedMember(controller,state,npc) && state.members.includes(npc.serial))
		{
			if(!npc.HasScriptTrigger(dungeonScript)) npc.AddScriptTrigger(dungeonScript);
			continue;
		}
		if(ValidateObject(npc.owner)) { npc.SetTag("DungeonEncounterController",null); npc.SetTag("DungeonEncounterRun",null); npc.RemoveScriptTrigger(dungeonScript); }
		else npc.Delete();
	}
	if(DungeonEnabled() && GetServerSetting("DoomAutoPlace")) EnsureWorld(items);
}
function onIterate(obj)
{
	if(recoveryItems && (IsController(obj)||IsStageSpawner(obj)||IsFixture(obj))) recoveryItems.push(obj.serial);
	if(recoveryMembers && ValidateObject(obj) && obj.isChar && obj.npc && obj.GetTag("DungeonEncounterController")) recoveryMembers.push(obj.serial);
	return false;
}
function onStart(item)
{
	if(IsStageSpawner(item)) DisableNativeRespawn(item);
}
function onDelete(object,objType)
{
	if(!ValidateObject(object) || !object.isItem) return;
	if(IsController(object))
	{
		const links=Links(object);
		ResetEncounter(object,"",false);
		for(let i=0;i<dungeonConfig.stages.length;i++) RemoveRoomFixtures(object,i);
		for(const serial of links)
		{
			const spawner=CalcItemFromSer(Number(serial)||0);
			if(IsStageSpawner(spawner) && Number(spawner.GetTag("DungeonController"))===object.serial)
			{ spawner.SetTag("DungeonController",null); spawner.SetTag("DungeonStage",null); DisableNativeRespawn(spawner); }
		}
	}
	else if(IsStageSpawner(object))
	{
		const controller=CalcItemFromSer(Number(object.GetTag("DungeonController"))||0);
		if(IsController(controller) && State(controller) && State(controller).phase!=="idle")
			ResetEncounter(controller,"A room spawner was removed.",true);
	}
	else if(IsFixture(object))
	{
		const controller=FixtureOwner(object);
		if(IsController(controller) && State(controller) && State(controller).phase!=="idle")
			ResetEncounter(controller,"A room fixture was removed.",true);
	}
}

// Room fixtures use persistent ownership and location records; no global switches or shared timers.
function UsesModernRules()
{
	return EraStringToNum(GetServerSetting("CoreShardEra"))>=EraStringToNum(dungeonConfig.modernEra);
}
function Rules(state) { return state && state.modern ? dungeonConfig.modernRules : dungeonConfig.aosRules; }
function IsFixture(item)
{
	return ValidateObject(item) && item.isItem && item.HasScriptTrigger(dungeonScript) &&
		Object.values(fixtureSections).includes(String(item.sectionID).toLowerCase());
}
function FixtureOwner(item)
{
	const serial=Number(item.GetTag("DungeonController"))||0;
	return serial?CalcItemFromSer(serial):null;
}
function FixtureRows(controller)
{
	const rows=GetData(controller,fixturesTag,[]);
	return Array.isArray(rows)?rows:[];
}
function FixtureRole(item) { return String(item.GetTag("DungeonFixtureRole")||""); }
function FixtureAnchor(item) { return GetData(item,"DungeonFixtureAnchor",null); }
function Fixture(controller,stage,role,serial,index=0)
{
	const item=serial?CalcItemFromSer(Number(serial)):null;
	if(!IsFixture(item) || ValidateObject(item.container) || !SameInstance(controller,item) ||
		Number(item.GetTag("DungeonController"))!==controller.serial || Number(item.GetTag("DungeonStage"))!==stage+1 ||
		FixtureRole(item)!==role || Number(item.GetTag("DungeonFixtureIndex"))!==index ||
		String(item.sectionID).toLowerCase()!==fixtureSections[role]) return null;
	const anchor=FixtureAnchor(item);
	if(!Array.isArray(anchor) || anchor.length!==5 || !controller.InRange(item,dungeonConfig.maxStageDistance)) return null;
	if(!AnchorMatches(item,anchor))
	{
		if((role!=="gate" && role!=="exit") || !item.isDoorOpen ||
			!AnchorMatches(item,[anchor[0]-1,anchor[1]+1,anchor[2],anchor[3],anchor[4]])) return null;
	}
	return item;
}
function RoomFixtures(controller,stage)
{
	const row=FixtureRows(controller)[stage];
	const spawner=LinkedSpawner(controller,stage);
	if(!spawner || !row || !Array.isArray(row.levers) || row.levers.length!==dungeonConfig.leverCount) return null;
	const result={};
	for(const role of ["gate","exit","trap","clue"])
	{
		result[role]=Fixture(controller,stage,role,row[role]);
		if(!result[role]) return null;
	}
	result.levers=row.levers.map((serial,i)=>Fixture(controller,stage,"lever",serial,i));
	if(result.levers.some(item=>!item)) return null;
	if(!controller.InRange(result.gate,20) || Math.abs(controller.z-result.gate.z)>5 ||
		[result.exit,result.trap,result.clue,...result.levers].some(item=>!spawner.InRange(item,20) || Math.abs(spawner.z-item.z)>5)) return null;
	return result;
}
function AllFixtures(controller) { return dungeonConfig.stages.every((_,i)=>!!RoomFixtures(controller,i)); }
function FixtureRoster(controller)
{
	return JSON.stringify(FixtureRows(controller).slice(0,dungeonConfig.stages.length));
}
function FixtureTooltip(item)
{
	const role=FixtureRole(item), controller=FixtureOwner(item);
	if(!IsController(controller)) return "Unlinked ward fixture";
	const stage=Number(item.GetTag("DungeonStage"))-1, state=State(controller);
	if(role==="exit") return "Return to the challenge controller";
	if(role==="gate") return dungeonConfig.stages[stage]?.name+" - "+(Available(controller) && state && state.phase!=="idle" && state.stage===stage?"Open":"Sealed");
	if(role==="lever") return "Rune "+(Number(item.GetTag("DungeonFixtureIndex"))+1);
	if(role==="clue") return "Ward inscription";
	return item.GetTag("DungeonTrapArmed")?"Armed spike ward":"Dormant spike ward";
}
function DoorBlocked(source,character)
{
	const anchor=FixtureAnchor(source);
	if(!anchor || !ValidateObject(character) || !SameInstance(source,character) || character.dead) return false;
	const x=source.isDoorOpen?anchor[0]:anchor[0]-1, y=source.isDoorOpen?anchor[1]:anchor[1]+1;
	return character.x===x && character.y===y && Math.abs(character.z-anchor[2])<=15 && (character.npc || character.online);
}
function SetWardDoor(door,open)
{
	if(!IsFixture(door)) return false;
	if(door.isDoorOpen===open) return true;
	const a=FixtureAnchor(door);
	if(!a || AreaCharacterFunction("DoorBlocked",door,3,null)>0) return false;
	const x=open?a[0]-1:a[0], y=open?a[1]+1:a[1];
	if(!SafeTile(x,y,a[2],a[3],a[4])) return false;
	// Door appearance and position follow the requested state; passage permission is checked separately.
	door.id=open?0x083A:0x0839;
	door.SetLocation(x,y,a[2],a[3],a[4]);
	door.isDoorOpen=open;
	door.SoundEffect(open?0x00EB:0x00F2,true);
	return true;
}
function SyncFacilities(controller,state)
{
	const active=state && state.phase!=="idle" && Available(controller);
	const rows=FixtureRows(controller);
	let pending=false;
	for(let stage=0;stage<rows.length;stage++)
	{
		const row=rows[stage]; if(!row) continue;
		const gate=Fixture(controller,stage,"gate",row.gate), exit=Fixture(controller,stage,"exit",row.exit);
		if(gate && !SetWardDoor(gate,!Available(controller) || !!(active && stage===state.stage))) pending=true;
		if(exit && !SetWardDoor(exit,true)) pending=true; // Escape is never blocked, even after a reset.
		const trap=Fixture(controller,stage,"trap",row.trap);
		const armed=!!(active && stage===state.stage && (state.phase==="puzzle" || state.phase==="active"));
		if(trap && !armed)
		{
			trap.SetTag("DungeonTrapArmed",null); trap.SetTag("DungeonTrapAt",null); trap.id=0x11A0;
		}
		if(Array.isArray(row.levers)) for(let i=0;i<row.levers.length;i++)
		{
			const lever=Fixture(controller,stage,"lever",row.levers[i],i);
			if(lever && (!active || stage!==state.stage || state.phase!=="puzzle")) lever.id=0x108F;
		}
	}
	controller.KillJSTimer(2,dungeonScript);
	if(pending && !active) controller.StartTimer(10000,2,dungeonScript);
}
function ValidPlacementAnchor(anchor)
{
	return Array.isArray(anchor) && anchor.length===5 && anchor.every(Number.isInteger) &&
		anchor[0]>=0 && anchor[0]<=32767 && anchor[1]>=0 && anchor[1]<=32767 &&
		anchor[2]>=-128 && anchor[2]<=127 && anchor[3]>=0 && anchor[3]<=255 &&
		anchor[4]>=0 && anchor[4]<=65535;
}
function SafeTile(x,y,z,world,instance)
{
	if(!ValidPlacementAnchor([x,y,z,world,instance]) || z===-128) return false;
	// Native map bindings require SpiderMonkey Int32 values, even when a
	// Number represented as a double has an integral mathematical value.
	x=x|0; y=y|0; z=z|0; world=world|0; instance=instance|0;
	if(!IsValidMapLocation(x,y,world)) return false;
	const terrain=GetMapElevation(x,y,world);
	if(z!==terrain && !CheckStaticFlag(x,y,z,world,9) && !CheckDynamicFlag(x,y,z,world,instance,9)) return false;
	return !CheckStaticFlag(x,y,z,world,7) && !DoesMapBlock(x,y,z,world,true,false,false,false) &&
		!DoesStaticBlock(x,y,z,world,false) && !DoesDynamicBlock(x,y,z,world,instance,true,false,false,false) &&
		!DoesCharacterBlock(x,y,z,world,instance);
}
function TileKey(a) { return a.join(","); }
function* PlacementElevations(x,y,oz,world,elevationTolerance,searchStaticFloors)
{
	const terrain=GetMapElevation(x,y,world);
	yield oz;
	if(terrain!==oz) yield terrain;
	// Dungeon floors may be statics at a different Z from both the
	// requested elevation and the underlying terrain (often void).
	if(searchStaticFloors) for(let delta=1;delta<=elevationTolerance;delta++)
	{
		for(const z of [oz+delta,oz-delta])
		{
			if(z<=-128 || z>127 || z===terrain) continue;
			if(CheckStaticFlag(x,y,z|0,world,9)) yield z;
		}
	}
}
function FindPlacement(origin,radius,reserved,door=false,options={})
{
	if(!ValidPlacementAnchor(origin) || !Number.isInteger(radius) || radius<0 || radius>256) return null;
	const [ox,oy,oz,world,instance]=origin.map(value=>value|0);
	const { elevationTolerance=5, accept=null, searchStaticFloors=false }=options;
	// Visit only the current ring, starting with tiles nearest the requested position.
	for(let r=0;r<=radius;r++) for(let dx=-r;dx<=r;dx++) for(let dy=-r;dy<=r;dy+=(Math.abs(dx)===r?1:2*r))
	{
		const x=(ox+dx)|0,y=(oy+dy)|0;
		if(x<0 || x>32767 || y<0 || y>32767) continue;
		if(accept && !accept(x,y)) continue;
		if(!IsValidMapLocation(x|0,y|0,world|0)) continue;
		for(const z of PlacementElevations(x,y,oz,world,elevationTolerance,searchStaticFloors))
		{
			const a=[x,y,z,world,instance], swing=[x-1,y+1,z,world,instance];
			if(Math.abs(z-oz)>elevationTolerance || reserved.has(TileKey(a)) || !SafeTile(...a)) continue;
			if(door && (reserved.has(TileKey(swing)) || !SafeTile(...swing))) continue;
			reserved.add(TileKey(a)); if(door) reserved.add(TileKey(swing));
			return a;
		}
	}
	return null;
}
function Offset(a,dx,dy) { return [a[0]+dx,a[1]+dy,a[2],a[3],a[4]]; }
function FindRoomPlacement(controller,offset,reserved,roomAnchors)
{
	if(!offset) return null;
	const layout=dungeonConfig.placement, lobby=Anchor(controller);
	const origin=Offset(lobby,offset[0],offset[1]);
	const distance=(x,y,a)=>Math.max(Math.abs(x-a[0]),Math.abs(y-a[1]));
	const accept=(x,y)=>distance(x,y,lobby)<=dungeonConfig.maxStageDistance &&
		distance(x,y,lobby)>=layout.roomSpacing && roomAnchors.every(a=>distance(x,y,a)>=layout.roomSpacing);
	return FindPlacement(origin,layout.searchRadius,reserved,false,{accept,searchStaticFloors:true}) ||
		FindPlacement(origin,layout.roomSearchRadius,reserved,false,
			{accept,searchStaticFloors:true,elevationTolerance:layout.roomElevationTolerance});
}
function CreateAt(section,a,kind="ITEM")
{
	if(!a) return null;
	const item=CreateDFNItem(null,null,section,1,kind,false,0xFFFF,a[3],a[4]);
	if(!ValidateObject(item)) return null;
	item.SetLocation(...a); item.movable=2; item.decayable=false;
	return item;
}
function PlacementReservations(controller)
{
	const reserved=new Set([TileKey(Anchor(controller))]);
	for(let i=0;i<dungeonConfig.stages.length;i++)
	{
		const spawner=LinkedSpawner(controller,i); if(spawner) reserved.add(TileKey(Anchor(spawner)));
		const row=FixtureRows(controller)[i]; if(!row) continue;
		for(const serial of [row.gate,row.exit,row.trap,row.clue,...(row.levers||[])])
		{
			const item=serial?CalcItemFromSer(serial):null;
			if(!IsFixture(item) || Number(item.GetTag("DungeonController"))!==controller.serial) continue;
			const a=FixtureAnchor(item); if(!a) continue;
			reserved.add(TileKey(a));
			if(["gate","exit"].includes(FixtureRole(item))) reserved.add(TileKey(Offset(a,-1,1)));
		}
	}
	return reserved;
}
function RemoveRoomFixtures(controller,stage)
{
	const rows=FixtureRows(controller),row=rows[stage]; if(!row) return;
	rows[stage]=null; controller.SetTag(fixturesTag,JSON.stringify(rows));
	for(const serial of [row.gate,row.exit,row.trap,row.clue,...(row.levers||[])])
	{
		const item=serial?CalcItemFromSer(serial):null;
		if(IsFixture(item) && Number(item.GetTag("DungeonController"))===controller.serial && Number(item.GetTag("DungeonStage"))===stage+1) item.Delete();
	}
}
function InstallRoomFixtures(controller,stage)
{
	if(RoomFixtures(controller,stage)) return true;
	const spawner=LinkedSpawner(controller,stage); if(!spawner) return false;
	RemoveRoomFixtures(controller,stage);
	const room=Anchor(spawner), lobby=Anchor(controller), reserved=PlacementReservations(controller), made=[];
	const row={levers:[]};
	function make(role,position,index=0)
	{
		const a=FindPlacement(position,8,reserved,role==="gate" || role==="exit");
		const item=CreateAt(fixtureSections[role],a);
		if(!item) return false;
		made.push(item);
		item.SetTag("DungeonController",String(controller.serial)); item.SetTag("DungeonStage",stage+1);
		item.SetTag("DungeonFixtureRole",role); item.SetTag("DungeonFixtureIndex",index);
		item.SetTag("DungeonFixtureAnchor",JSON.stringify(a));
		if(role==="lever") { row.levers.push(item.serial); item.name="Ward rune "+(index+1); }
		else { row[role]=item.serial; if(role==="gate") item.name=dungeonConfig.stages[stage].name+" door"; }
		return true;
	}
	// Entry doors form a hub; exit, inscription, trap and switches belong to the linked room.
	const gateOffset=[[-3,-3],[3,-3],[-3,3],[3,3]][stage%4];
	const ok=make("gate",Offset(lobby,gateOffset[0],gateOffset[1])) && make("exit",Offset(room,0,4)) &&
		make("trap",Offset(room,2,0)) && make("clue",Offset(room,-2,2)) &&
		Array.from({length:dungeonConfig.leverCount},(_,i)=>i).every(i=>make("lever",Offset(room,-3+i*2,-3),i));
	if(!ok) { for(const item of made) if(ValidateObject(item)) item.Delete(); return false; }
	const rows=FixtureRows(controller); rows[stage]=row; controller.SetTag(fixturesTag,JSON.stringify(rows));
	return true;
}
function EnsureFacilities(controller)
{
	if(!Available(controller) || !AllLinked(controller) || (State(controller) && State(controller).phase!=="idle")) return false;
	let ok=true;
	for(let i=0;i<dungeonConfig.stages.length;i++) if(!InstallRoomFixtures(controller,i)) ok=false;
	SyncFacilities(controller,null);
	return ok && AllFixtures(controller);
}
function EnsureWorld(items)
{
	const layout=dungeonConfig.placement;
	if(!layout || !dungeonConfig.worlds.includes(layout.anchor[3])) return;
	const controllers=items.map(serial=>CalcItemFromSer(serial)).filter(IsController);
	// Existing manually installed challenges are respected; never create a second layout nearby.
	for(const controller of controllers)
	{
		if(AllLinked(controller) && (!State(controller) || State(controller).phase==="idle")) EnsureFacilities(controller);
	}
	let controller=controllers.find(item=>String(item.GetTag("DungeonPlacementKey"))===layout.key);
	if(!controller && controllers.some(item=>SameInstance(item,{worldnumber:layout.anchor[3],instanceID:layout.anchor[4]}) &&
		Math.max(Math.abs(item.x-layout.anchor[0]),Math.abs(item.y-layout.anchor[1]))<=dungeonConfig.maxStageDistance)) return;
	if(controller && State(controller) && State(controller).phase!=="idle") return;
	if(!controller)
	{
		const a=FindPlacement(layout.anchor,layout.searchRadius,new Set());
		controller=CreateAt(controllerSection,a);
		if(!controller) { Console.Warning("Dungeon placement: no usable controller location."); return; }
		controller.SetTag("DungeonPlacementKey",layout.key);
	}
	const links=Links(controller), reserved=PlacementReservations(controller), missing=[], roomAnchors=[];
	for(let i=0;i<dungeonConfig.stages.length;i++)
	{
		const spawner=LinkedSpawner(controller,i);
		if(spawner) roomAnchors.push(Anchor(spawner));
	}
	for(let i=0;i<dungeonConfig.stages.length;i++)
	{
		if(LinkedSpawner(controller,i)) continue;
		const offset=layout.roomOffsets[i];
		const a=FindRoomPlacement(controller,offset,reserved,roomAnchors);
		if(!a)
		{
			const location=offset?" near "+Offset(Anchor(controller),offset[0],offset[1]).slice(0,3).join(","):" (missing room offset)";
			Console.Warning("Dungeon placement: no usable tile for "+dungeonConfig.stages[i].name+location);
			continue;
		}
		missing.push([i,a]);
		roomAnchors.push(a);
	}
	for(const [i,a] of missing)
	{
		const spawner=CreateAt(spawnerSection,a,"SPAWNER");
		if(!spawner) { Console.Warning("Dungeon placement: spawner creation failed for "+dungeonConfig.stages[i].name); continue; }
		DisableNativeRespawn(spawner); spawner.SetTag("DungeonController",String(controller.serial)); spawner.SetTag("DungeonStage",i+1);
		links[i]=spawner.serial; controller.SetTag(linksTag,JSON.stringify(links));
	}
	if(AllLinked(controller) && !EnsureFacilities(controller)) Console.Warning("Dungeon placement: some room fixtures require GM placement or a layout adjustment.");
}
function GateTravel(player,destination,controller)
{
	const reserved=PlacementReservations(controller);
	const a=FindPlacement(Anchor(destination),4,reserved);
	if(!a) { player.SysMessage("The other side of the ward is obstructed."); return false; }
	if(!player.dead) for(const pet of player.GetFollowerList())
	{
		if(ValidateObject(pet) && !pet.dead && SameInstance(player,pet) && pet.wandertype===1 && pet.InRange(player,12))
		{
			const spot=FindPlacement(a,3,reserved); if(spot) { pet.Teleport(...spot); pet.Follow(player); }
		}
	}
	player.Teleport(...a);
	return true;
}
function PuzzleClue(player,state)
{
	if(!state.puzzle || state.puzzle.solved) { player.SysMessage("The runes are quiet."); return; }
	player.SysMessage("Rune order: "+state.puzzle.sequence.map(i=>i+1).join(" - ")+". Progress: "+state.puzzle.progress+" / "+state.puzzle.sequence.length+".");
}
function StartPuzzle(controller,state,spawner)
{
	const rules=Rules(state), sequence=[];
	const runes=Array.from({length:dungeonConfig.leverCount},(_,i)=>i);
	if(!runes.length || rules.puzzleLength<1) { ResetEncounter(controller,"The ward puzzle is misconfigured.",true); return; }
	while(sequence.length<rules.puzzleLength)
	{
		let choices=runes.filter(i=>i!==sequence[sequence.length-1]);
		if(!state.modern && sequence.length<runes.length) choices=choices.filter(i=>!sequence.includes(i));
		if(!choices.length) choices=runes;
		sequence.push(choices[RandomNumber(0,choices.length-1)]);
	}
	state.phase="puzzle"; state.puzzle={sequence,progress:0,expires:Date.now()+rules.puzzleSeconds*1000,retryAt:0,solved:false};
	SaveState(controller,state);
	const fixtures=RoomFixtures(controller,state.stage);
	if(fixtures) for(const lever of fixtures.levers) lever.id=0x108F;
	spawner.TextMessage("Read the inscription and awaken the runes in order.");
}
function UseRune(player,controller,state,item)
{
	const puzzle=state.puzzle, now=Date.now();
	if(!puzzle || puzzle.solved || now>=puzzle.expires || now<puzzle.retryAt) { player.SysMessage("The ward is not accepting runes right now."); return; }
	const index=Number(item.GetTag("DungeonFixtureIndex"));
	if(puzzle.sequence[puzzle.progress]!==index)
	{
		puzzle.progress=0; puzzle.retryAt=now+dungeonConfig.puzzleRetrySeconds*1000;
		SaveState(controller,state);
		const room=RoomFixtures(controller,state.stage); if(room) for(const lever of room.levers) lever.id=0x108F;
		player.SysMessage("The ward rejects the sequence. Try again when it cools.");
		player.StaticEffect(0x3709,3,15); player.Damage(Rules(state).trapDamage[0],5); return;
	}
	puzzle.progress++; puzzle.solved=puzzle.progress===puzzle.sequence.length;
	SaveState(controller,state);
	item.id=item.id===0x108F?0x1090:0x108F; item.SoundEffect(0x0057,true);
	player.SysMessage(puzzle.solved?"The ward is unlocked. Prepare for battle!":"The rune resonates.");
}
function UseFixture(player,item)
{
	const controller=FixtureOwner(item), stage=Number(item.GetTag("DungeonStage"))-1,role=FixtureRole(item);
	if(!IsController(controller) || !player.socket || !SameInstance(player,item) || !player.InRange(item,3) || !player.CanSee(item)) return false;
	const room=RoomFixtures(controller,stage);
	// Escape remains available even if another fixture was deleted or the encounter was disabled.
	if(role==="exit" && Fixture(controller,stage,role,item.serial)) { GateTravel(player,controller,controller); return false; }
	if(!room || !Available(controller) || !PlayerEligible(player)) return false;
	const state=State(controller);
	if(!state || state.phase==="idle" || state.stage!==stage || !ValidActive(controller,state)) { player.SysMessage("This ward is sealed."); return false; }
	if(role==="gate" && room.gate.serial===item.serial)
	{
		if(!Array.isArray(state.admitted)) state.admitted=[];
		if(!state.admitted.includes(player.serial) && state.admitted.length>=dungeonConfig.maxContributors) { player.SysMessage("The ward is at capacity."); return false; }
		if(GateTravel(player,LinkedSpawner(controller,stage),controller) && !state.admitted.includes(player.serial))
		{ state.admitted.push(player.serial); SaveState(controller,state); }
	}
	else if(!Array.isArray(state.admitted) || !state.admitted.includes(player.serial)) player.SysMessage("Enter through the ward door first.");
	else if(role==="clue" && state.phase==="puzzle") PuzzleClue(player,state);
	else if(role==="lever" && state.phase==="puzzle" && room.levers.some(lever=>lever.serial===item.serial)) UseRune(player,controller,state,item);
	else if(role==="clue" || role==="lever") player.SysMessage("The runes are quiet.");
	return false;
}
function TrapTarget(trap,player)
{
	if(!PlayerEligible(player) || !SameInstance(trap,player) || Math.abs(trap.z-player.z)>5 || !player.InRange(trap,dungeonConfig.trapRadius)) return false;
	const controller=FixtureOwner(trap),state=IsController(controller)?State(controller):null;
	if(!state || !Array.isArray(state.admitted) || !state.admitted.includes(player.serial) || !ValidActive(controller,state) || Number(trap.GetTag("DungeonStage"))!==state.stage+1 ||
		(state.phase!=="active" && state.phase!=="puzzle")) return false;
	const damage=Rules(state).trapDamage;
	player.StaticEffect(0x3709,3,15); player.Damage(RandomNumber(damage[0],damage[1]));
	return true;
}
function TickTrap(controller,state)
{
	const fixtures=RoomFixtures(controller,state.stage); if(!fixtures) return;
	const trap=fixtures.trap, now=Date.now(), ready=Number(trap.GetTag("DungeonTrapAt"))||0;
	if(trap.id!==0x11A0) trap.id=0x11A0;
	if(!trap.GetTag("DungeonTrapArmed"))
	{
		trap.SetTag("DungeonTrapArmed",1); trap.SetTag("DungeonTrapAt",String(now+dungeonConfig.tickMs));
		trap.TextMessage("The floor ward begins to rattle."); return;
	}
	if(now<ready) return;
	trap.SetTag("DungeonTrapAt",String(now+Rules(state).trapIntervalMs));
	trap.id=0x11A2;
	trap.SoundEffect(0x022C,true);
	AreaCharacterFunction("TrapTarget",trap,dungeonConfig.trapRadius,null);
}
