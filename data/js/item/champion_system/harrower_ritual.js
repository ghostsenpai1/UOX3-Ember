// Ember's configurable convergence encounter. Reuses the existing NPC DFNs.
// Place ember_harrower_altar in an accessible, open location via the GM add command.
const ritualConfig = {
	enabled: true,
	minimumEra: "lbr",
	worlds: [0],
	// Keys correspond to Ember's existing championType tags.
	skulls: {
		1: "ember_champion_skull_abyss",
		2: "ember_champion_skull_arachnid",
		3: "ember_champion_skull_cold",
		4: "ember_champion_skull_forest",
		5: "ember_champion_skull_unholy",
		6: "ember_champion_skull_vermin"
	},
	bossForms: ["theharrower", "trueharrower"],
	guardSection: "tentacles_of_the_harrower",
	guardCount: 4,
	guardsShieldFinalForm: true,
	encounterMinutes: 120,
	cooldownMinutes: 30,
	spawnRadius: 8,
	leashRadius: 36,
	tickMs: 5000,
	rewardGold: 10000,
	rewardPlayers: 12,
	minRewardDamage: 100,
	rewardActivityMinutes: 15,
	maxContributors: 128
};
const shrineSection = "ember_harrower_altar";
const phase = { first: 1, transition: 2, final: 3, cleanup: 4 };
let activeShrine = 0;
let scanShrines = null;
let scanMembers = null;
const requiredTypes = Object.keys(ritualConfig.skulls).map(Number);
const requiredMask = requiredTypes.reduce((mask,type)=>mask | (1 << type),0);
const configValid = requiredTypes.length>0 && requiredTypes.every(type=>Number.isInteger(type) && type>=1 && type<=30) &&
	new Set(Object.values(ritualConfig.skulls)).size===requiredTypes.length && ritualConfig.bossForms.length===2;

function IsShrine(item)
{
	return ValidateObject(item) && item.isItem && String(item.sectionID).toLowerCase() === shrineSection && item.HasScriptTrigger(7506);
}
function Available(shrine)
{
	return configValid && ritualConfig.enabled && IsShrine(shrine) && !ValidateObject(shrine.container) &&
		ritualConfig.worlds.includes(shrine.worldnumber) &&
		EraStringToNum(GetServerSetting("CoreShardEra")) >= EraStringToNum(ritualConfig.minimumEra);
}
function AwardChampionSkull(altar,player)
{
	if(!configValid || !ritualConfig.enabled || !ValidateObject(altar) || !ValidateObject(player) || !player.socket || player.npc || player.dead ||
		player.isGM || player.isCounselor || !ritualConfig.worlds.includes(altar.worldnumber) ||
		player.worldnumber!==altar.worldnumber || player.instanceID!==altar.instanceID ||
		EraStringToNum(GetServerSetting("CoreShardEra"))<EraStringToNum(ritualConfig.minimumEra)) return false;
	const section=ritualConfig.skulls[Number(altar.GetTag("championType"))];
	if(!section) return false;
	const skull=CreateDFNItem(player.socket,player,section,1,"ITEM",true);
	if(!ValidateObject(skull)) { Console.Log("[Convergence] Failed to award skull "+section+" to "+player.serial); return false; }
	skull.Refresh();
	player.SysMessage("You have earned a champion skull offering.");
	return true;
}
function Offerings(shrine)
{
	return (Number(shrine.GetTag("HarrowerOfferings"))||0) & requiredMask;
}
function ActivePhase(shrine) { return Number(shrine.GetTag("HarrowerPhase"))||0; }
function ActiveController()
{
	if(!activeShrine) return null;
	const shrine=CalcItemFromSer(activeShrine);
	if(!IsShrine(shrine) || !ActivePhase(shrine)) { activeShrine=0; return null; }
	return shrine;
}
function NearShrine(player,shrine)
{
	return ValidateObject(player) && !player.npc && !player.dead && player.socket && Available(shrine) &&
		player.worldnumber===shrine.worldnumber && player.instanceID===shrine.instanceID &&
		player.InRange(shrine,3) && player.CanSee(shrine);
}
function InBackpack(player,item)
{
	if(!ValidateObject(player.pack) || !ValidateObject(item) || !item.isItem) return false;
	let parent=item.container;
	for(let depth=0;depth<64 && ValidateObject(parent) && parent.isItem;depth++)
	{
		if(parent.serial===player.pack.serial) return true;
		parent=parent.container;
	}
	return false;
}
function MissingNames(shrine)
{
	const current=Offerings(shrine);
	return requiredTypes.filter(type=>!(current & (1<<type))).map(type=>ritualConfig.skulls[type].replace("ember_champion_skull_",""));
}
function onTooltip(item)
{
	if(!IsShrine(item)) return "";
	const missing=MissingNames(item), state=ActivePhase(item);
	const cooldown=Math.max(0,Math.ceil(((Number(item.GetTag("HarrowerCooldown"))||0)-Date.now())/60000));
	return state ? "Encounter active" : cooldown ? "Cooldown: "+cooldown+" min" : "Offerings: "+(requiredTypes.length-missing.length)+"/"+requiredTypes.length+
		(missing.length ? "\nMissing: "+missing.join(", ") : "\nReady to summon");
}
function onUseChecked(player,shrine)
{
	if(!NearShrine(player,shrine)) return false;
	if(ActiveController()) { player.SysMessage("A convergence encounter is already active."); return false; }
	if(Number(shrine.GetTag("HarrowerCooldown"))>Date.now()) { player.SysMessage("The shrine is recovering."); return false; }
	if(Offerings(shrine)===requiredMask)
	{
		if(!BeginEncounter(shrine)) player.SysMessage("The shrine cannot find a suitable creature spawn. Offerings remain stored.");
		return false;
	}
	player.socket.harrowerTargetShrine=shrine.serial;
	player.socket.CustomTarget(0,"Choose a champion skull from your backpack. The offering will be consumed.");
	return false;
}
function onCallback0(socket,item)
{
	const serial=Number(socket.harrowerTargetShrine)||0;
	socket.harrowerTargetShrine=null;
	if(!serial || socket.GetByte(11)===255) return;
	const shrine=CalcItemFromSer(serial),player=socket.currentChar;
	if(!NearShrine(player,shrine) || ActiveController() || Number(shrine.GetTag("HarrowerCooldown"))>Date.now()) return;
	if(!InBackpack(player,item) || item.amount!==1) { player.SysMessage("Select a single skull from your backpack."); return; }
	const section=String(item.sectionID).toLowerCase();
	const type=requiredTypes.find(key=>ritualConfig.skulls[key]===section);
	if(!type) { player.SysMessage("That is not a valid champion skull offering."); return; }
	const previous=Offerings(shrine), bit=1<<type;
	if(previous & bit) { player.SysMessage("This offering is already present."); return; }
	shrine.SetTag("HarrowerOfferings",previous|bit);
	item.Delete();
	shrine.Refresh();
	const missing=MissingNames(shrine);
	if(missing.length) player.SysMessage("Offering accepted. Still needed: "+missing.join(", ")+".");
	else if(!BeginEncounter(shrine)) player.SysMessage("All offerings are stored. Use the shrine again to retry summoning.");
}
function Anchor(shrine)
{
	try { return JSON.parse(shrine.GetTag("HarrowerAnchor")||"null"); }
	catch(e) { return null; }
}
function AnchorValid(shrine)
{
	const a=Anchor(shrine);
	return Array.isArray(a) && a.length===5 && a[0]===shrine.x && a[1]===shrine.y && a[2]===shrine.z &&
		a[3]===shrine.worldnumber && a[4]===shrine.instanceID;
}
function SpawnSpot(shrine)
{
	const world=shrine.worldnumber,instance=shrine.instanceID;
	for(let i=0;i<80;i++)
	{
		const x=shrine.x+RandomNumber(-ritualConfig.spawnRadius,ritualConfig.spawnRadius);
		const y=shrine.y+RandomNumber(-ritualConfig.spawnRadius,ritualConfig.spawnRadius);
		if(Math.max(Math.abs(x-shrine.x),Math.abs(y-shrine.y))<2 || !IsValidMapLocation(x,y,world)) continue;
		const terrainZ=GetMapElevation(x,y,world);
		const surfaces=[terrainZ];
		if(shrine.z!==terrainZ && (CheckStaticFlag(x,y,shrine.z,world,9) || CheckDynamicFlag(x,y,shrine.z,world,instance,9))) surfaces.unshift(shrine.z);
		for(const z of surfaces)
		{
			if(Math.abs(z-shrine.z)>20 || CheckStaticFlag(x,y,z,world,7) || DoesMapBlock(x,y,z,world,true,false,false,false) ||
				DoesStaticBlock(x,y,z,world,false) || DoesDynamicBlock(x,y,z,world,instance,true,false,true,false)) continue;
			return [x,y,z];
		}
	}
	return null;
}
function Roster(shrine)
{
	return String(shrine.GetTag("HarrowerRoster")||"").split(",").map(Number).filter(n=>n>0);
}
function Track(shrine,npc)
{
	const list=Roster(shrine);
	if(!list.includes(npc.serial)) { list.push(npc.serial); shrine.SetTag("HarrowerRoster",list.join(",")); }
}
function SpawnMember(shrine,section,role)
{
	const loc=SpawnSpot(shrine);
	if(!loc) return null;
	const npc=SpawnNPC(section,loc[0],loc[1],loc[2],shrine.worldnumber,shrine.instanceID,false);
	if(!ValidateObject(npc)) return null;
	npc.SetTag("HarrowerController",String(shrine.serial));
	npc.SetTag("HarrowerRole",role);
	npc.AddScriptTrigger(7501); // Native damage hook already dispatches for this script.
	npc.AddScriptTrigger(7506);
	Track(shrine,npc);
	npc.Wander(loc[0],loc[1],8);
	return npc;
}
function OwnedMember(shrine,npc)
{
	return ValidateObject(npc) && npc.npc && String(npc.GetTag("HarrowerController"))===String(shrine.serial);
}
function LivingMember(shrine,npc)
{
	return OwnedMember(shrine,npc) && !npc.dead && !npc.GetTempTag("HarrowerDeathHandled") && !ValidateObject(npc.owner);
}
function DetachMember(npc)
{
	npc.SetTag("HarrowerController",null);
	npc.SetTag("HarrowerRole",null);
	npc.RemoveScriptTrigger(7501);
	npc.RemoveScriptTrigger(7506);
}
function CleanupMembers(shrine)
{
	for(const serial of Roster(shrine))
	{
		const npc=CalcCharFromSer(serial);
		if(!OwnedMember(shrine,npc) || npc.dead || npc.GetTempTag("HarrowerDeathHandled")) continue;
		if(ValidateObject(npc.owner)) DetachMember(npc);
		else npc.Delete();
	}
	shrine.SetTag("HarrowerRoster",null);
}
function MaintainMembers(shrine)
{
	const list=[];
	for(const serial of Roster(shrine))
	{
		const npc=CalcCharFromSer(serial);
		if(OwnedMember(shrine,npc) && ValidateObject(npc.owner)) { DetachMember(npc); continue; }
		if(!LivingMember(shrine,npc)) continue;
		list.push(serial);
		if(npc.worldnumber!==shrine.worldnumber || npc.instanceID!==shrine.instanceID || !npc.InRange(shrine,ritualConfig.leashRadius))
		{
			const loc=SpawnSpot(shrine);
			if(loc) { npc.SetLocation(loc[0],loc[1],loc[2],shrine.worldnumber,shrine.instanceID); npc.Wander(loc[0],loc[1],8); }
		}
	}
	shrine.SetTag("HarrowerRoster",list.join(",")||null);
}
function ResetEncounter(shrine,cooldown)
{
	shrine.KillJSTimer(1,7506);
	CleanupMembers(shrine);
	for(const tag of ["HarrowerPhase","HarrowerBoss","HarrowerRoster","HarrowerDeadline","HarrowerAnchor","HarrowerCredit"])
		shrine.SetTag(tag,null);
	if(cooldown) shrine.SetTag("HarrowerCooldown",String(Date.now()+ritualConfig.cooldownMinutes*60000));
	if(activeShrine===shrine.serial) activeShrine=0;
	shrine.Refresh();
}
function BeginEncounter(shrine)
{
	if(!Available(shrine) || ActiveController() || ActivePhase(shrine) ||
		Number(shrine.GetTag("HarrowerCooldown"))>Date.now() || Offerings(shrine)!==requiredMask) return false;
	activeShrine=shrine.serial;
	shrine.SetTag("HarrowerAnchor",JSON.stringify([shrine.x,shrine.y,shrine.z,shrine.worldnumber,shrine.instanceID]));
	shrine.SetTag("HarrowerPhase",phase.first);
	shrine.SetTag("HarrowerDeadline",String(Date.now()+ritualConfig.encounterMinutes*60000));
	const boss=SpawnMember(shrine,ritualConfig.bossForms[0],"boss");
	if(!ValidateObject(boss)) { ResetEncounter(shrine,false); return false; }
	shrine.SetTag("HarrowerBoss",String(boss.serial));
	// Offerings are committed only after successful first-form creation.
	shrine.SetTag("HarrowerOfferings",null);
	shrine.SetTag("HarrowerCooldown",null);
	shrine.StartTimer(ritualConfig.tickMs,1,7506);
	shrine.TextMessage("The convergence has begun!");
	shrine.Refresh();
	return true;
}
function SpawnFinalForm(shrine)
{
	const boss=SpawnMember(shrine,ritualConfig.bossForms[1],"boss");
	if(!ValidateObject(boss)) return false;
	shrine.SetTag("HarrowerBoss",String(boss.serial));
	shrine.SetTag("HarrowerPhase",phase.final);
	let guards=0;
	for(let i=0;i<ritualConfig.guardCount;i++) if(ValidateObject(SpawnMember(shrine,ritualConfig.guardSection,"guard"))) guards++;
	if(guards<ritualConfig.guardCount) Console.Log("[Convergence] Spawned "+guards+" of "+ritualConfig.guardCount+" configured guards.");
	shrine.TextMessage("The second form has emerged!");
	return true;
}
function HasGuards(shrine)
{
	return Roster(shrine).some(serial=>{
		const npc=CalcCharFromSer(serial);
		return LivingMember(shrine,npc) && npc.GetTag("HarrowerRole")==="guard";
	});
}
function onDamage(npc,attacker,amount,damageType)
{
	if(!ritualConfig.guardsShieldFinalForm || !ValidateObject(npc) || npc.GetTag("HarrowerRole")!=="boss") return true;
	const shrine=CalcItemFromSer(Number(npc.GetTag("HarrowerController"))||0);
	if(!IsShrine(shrine) || ActivePhase(shrine)!==phase.final || String(shrine.GetTag("HarrowerBoss"))!==String(npc.serial)) return true;
	if(!HasGuards(shrine)) return true;
	if(ValidateObject(attacker) && attacker.socket && Date.now()-(Number(attacker.GetTempTag("HarrowerShieldNotice"))||0)>5000)
	{
		attacker.SetTempTag("HarrowerShieldNotice",String(Date.now()));
		attacker.SysMessage("The remaining guardians protect this creature.");
	}
	return false;
}
function ReadCredit(shrine)
{
	try { return JSON.parse(shrine.GetTag("HarrowerCredit")||"{}"); }
	catch(e) { return {}; }
}
function RecordEncounterDamage(attacker,victim,amount)
{
	if(!ValidateObject(attacker) || !ValidateObject(victim) || amount<=0 || !victim.GetTag("HarrowerController")) return;
	const shrine=CalcItemFromSer(Number(victim.GetTag("HarrowerController")));
	if(!IsShrine(shrine) || !LivingMember(shrine,victim) || ![phase.first,phase.final].includes(ActivePhase(shrine))) return;
	const player=attacker.npc ? attacker.owner : attacker;
	if(!ValidateObject(player) || player.npc || player.dead || !player.socket || player.isGM || player.isCounselor ||
		player.worldnumber!==shrine.worldnumber || player.instanceID!==shrine.instanceID || !player.InRange(shrine,ritualConfig.leashRadius+10)) return;
	const credit=ReadCredit(shrine),key=String(player.serial),now=Date.now();
	const previous=credit[key]||[0,now];
	credit[key]=[Math.min(2000000000,previous[0]+amount),now];
	const entries=Object.entries(credit).sort((a,b)=>b[1][0]-a[1][0]).slice(0,ritualConfig.maxContributors);
	shrine.SetTag("HarrowerCredit",JSON.stringify(Object.fromEntries(entries)));
}
function AwardCompletion(shrine)
{
	const now=Date.now();
	const entries=Object.entries(ReadCredit(shrine)).sort((a,b)=>b[1][0]-a[1][0]);
	const scrollRecipients=[];
	for(const [serial,entry] of entries)
	{
		if(entry[0]<ritualConfig.minRewardDamage || now-entry[1]>ritualConfig.rewardActivityMinutes*60000) continue;
		const player=CalcCharFromSer(Number(serial));
		if(!ValidateObject(player) || player.npc || player.dead || !player.socket || player.isGM || player.isCounselor ||
			player.worldnumber!==shrine.worldnumber || player.instanceID!==shrine.instanceID || !player.InRange(shrine,ritualConfig.leashRadius+10)) continue;
		TriggerEvent(7508,"RecordHarrowerTitle",player);
		if(scrollRecipients.length>=ritualConfig.rewardPlayers) continue;
		scrollRecipients.push(player.serial);
		if(ritualConfig.rewardGold>0)
		{
			const gold=CreateDFNItem(player.socket,player,"0x0eed",Math.min(65535,ritualConfig.rewardGold),"ITEM",true);
			if(!ValidateObject(gold)) { Console.Log("[Convergence] Failed to create gold reward for "+serial); continue; }
			gold.Refresh();
		}
		player.SysMessage("You have completed the convergence encounter!");
	}
	TriggerEvent(7507,"AwardStatScrolls",shrine,JSON.stringify(scrollRecipients));
}
function EncounterDeath(npc)
{
	if(!ValidateObject(npc) || npc.GetTempTag("HarrowerDeathHandled")) return;
	const shrine=CalcItemFromSer(Number(npc.GetTag("HarrowerController"))||0);
	if(!IsShrine(shrine) || !OwnedMember(shrine,npc) || !ActivePhase(shrine) || ValidateObject(npc.owner)) return;
	npc.SetTempTag("HarrowerDeathHandled",1);
	if(npc.GetTag("HarrowerRole")!=="boss" || String(shrine.GetTag("HarrowerBoss"))!==String(npc.serial)) return;
	const current=ActivePhase(shrine);
	if(current===phase.first)
	{
		shrine.SetTag("HarrowerPhase",phase.transition);
		shrine.SetTag("HarrowerBoss",null);
	}
	else if(current===phase.final)
	{
		// Change state before any rewards, so repeated callbacks cannot pay twice.
		shrine.SetTag("HarrowerPhase",phase.cleanup);
		shrine.SetTag("HarrowerBoss",null);
		shrine.TextMessage("The convergence is complete!");
		AwardCompletion(shrine);
	}
}
function onTimer(shrine,id)
{
	if(id!==1 || !IsShrine(shrine) || !ActivePhase(shrine)) return;
	const current=ActivePhase(shrine);
	if(current===phase.cleanup) { ResetEncounter(shrine,true); return; }
	if(!Available(shrine) || !AnchorValid(shrine) || Number(shrine.GetTag("HarrowerDeadline"))<=Date.now())
	{
		shrine.TextMessage("The convergence has dissipated.");
		ResetEncounter(shrine,true);
		return;
	}
	MaintainMembers(shrine);
	if(current===phase.transition) SpawnFinalForm(shrine); // Retry safely if the spawn fails.
	else
	{
		const serial=Number(shrine.GetTag("HarrowerBoss"))||0;
		const boss=serial ? CalcCharFromSer(serial) : null;
		if(!LivingMember(shrine,boss)) { ResetEncounter(shrine,true); return; } // GM deletion is not a victory.
	}
	shrine.StartTimer(ritualConfig.tickMs,1,7506);
}
function onScriptLoad()
{
	scanShrines=[];
	IterateOver("ITEM");
	const list=scanShrines;
	scanShrines=null;
	scanMembers=[];
	IterateOver("CHARACTER");
	const members=scanMembers;
	scanMembers=null;
	// Rebuild persistent membership from tagged live NPCs; remove orphaned encounter creatures.
	for(const serial of members)
	{
		const npc=CalcCharFromSer(serial);
		if(!ValidateObject(npc) || npc.dead) continue;
		const controller=CalcItemFromSer(Number(npc.GetTag("HarrowerController")));
		if(IsShrine(controller) && ActivePhase(controller)) Track(controller,npc);
		else if(ValidateObject(npc.owner)) DetachMember(npc);
		else npc.Delete();
	}
	activeShrine=0;
	for(const serial of list)
	{
		const shrine=CalcItemFromSer(serial);
		if(!IsShrine(shrine) || !ActivePhase(shrine)) continue;
		if(activeShrine || !Available(shrine) || !AnchorValid(shrine)) { ResetEncounter(shrine,true); continue; }
		activeShrine=shrine.serial;
		shrine.KillJSTimer(1,7506);
		shrine.StartTimer(1000,1,7506);
	}
}
function onIterate(item)
{
	if(scanShrines && IsShrine(item) && ActivePhase(item)) scanShrines.push(item.serial);
	if(scanMembers && ValidateObject(item) && item.isChar && item.npc && item.GetTag("HarrowerController")) scanMembers.push(item.serial);
	return false;
}
function AdminReset(shrine)
{
	if(!IsShrine(shrine)) return false;
	ResetEncounter(shrine,!!ActivePhase(shrine));
	return true;
}
function onDelete(obj,objType)
{
	if(!IsShrine(obj)) return;
	// Coordinates are already invalidated during engine cleanup; only use stored serials.
	CleanupMembers(obj);
	obj.KillJSTimer(1,7506);
	if(activeShrine===obj.serial) activeShrine=0;
}
