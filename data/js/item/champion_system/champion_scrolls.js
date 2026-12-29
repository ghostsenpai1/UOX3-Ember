// Ember champion rewards. Values are in whole stat points or tenths of a skill point.
const championScrollConfig = {
	stat: { enabled:true, minimumEra:"lbr", count:16,
		weights:[{bonus:5,weight:40},{bonus:10,weight:30},{bonus:15,weight:18},{bonus:20,weight:9},{bonus:25,weight:3}] },
	// Publish 57 preceded SA; ML is Ember's closest expansion bucket.
	transcendence: { enabled:true, minimumEra:"ml", chance:3, feluccaShare:50,
		feluccaRange:[6,10], otherRange:[1,5], maximumValue:50 }
};
const statSections = [5,10,15,20,25];
const skillKeys = ["alchemy","anatomy","animallore","itemid","armslore","parrying","begging","blacksmithing","bowcraft","peacemaking",
	"camping","carpentry","cartography","cooking","detectinghidden","enticement","evaluatingintel","healing","fishing","forensics",
	"herding","hiding","provocation","inscription","lockpicking","magery","magicresistance","tactics","snooping","musicianship",
	"poisoning","archery","spiritspeak","stealing","tailoring","taming","tasteid","tinkering","tracking","veterinary",
	"swordsmanship","macefighting","fencing","wrestling","lumberjacking","mining","meditation","stealth","removetrap",
	"necromancy","focus","chivalry","bushido","ninjitsu","spellweaving","imbuing","mysticism","throwing"];
const skillLabels = ["Alchemy","Anatomy","Animal Lore","Item Identification","Arms Lore","Parrying","Begging","Blacksmithing","Bowcraft","Peacemaking",
	"Camping","Carpentry","Cartography","Cooking","Detecting Hidden","Discordance","Evaluate Intelligence","Healing","Fishing","Forensics",
	"Herding","Hiding","Provocation","Inscription","Lockpicking","Magery","Magic Resistance","Tactics","Snooping","Musicianship",
	"Poisoning","Archery","Spirit Speak","Stealing","Tailoring","Animal Taming","Taste Identification","Tinkering","Tracking","Veterinary",
	"Swordsmanship","Mace Fighting","Fencing","Wrestling","Lumberjacking","Mining","Meditation","Stealth","Remove Trap",
	"Necromancy","Focus","Chivalry","Bushido","Ninjitsu","Spellweaving","Imbuing","Mysticism","Throwing"];
function Era() { return EraStringToNum(GetServerSetting("CoreShardEra")); }
function Enabled(config) { return config.enabled && Era()>=EraStringToNum(config.minimumEra); }
function AvailableCount()
{
	const e=Era();
	return e>=EraStringToNum("sa")?58:e>=EraStringToNum("ml")?55:e>=EraStringToNum("se")?54:e>=EraStringToNum("aos")?52:49;
}
function Eligible(player)
{
	return ValidateObject(player) && player.isChar && !player.npc && !player.dead && player.socket;
}
function InPack(player,item)
{
	if(!Eligible(player) || !ValidateObject(item) || !item.isItem || item.amount!==1 || !ValidateObject(player.pack)) return false;
	let parent=item.container;
	for(let i=0;i<64 && ValidateObject(parent) && parent.isItem;i++,parent=parent.container)
		if(parent.serial===player.pack.serial) return true;
	return false;
}
function ScrollData(item)
{
	if(!ValidateObject(item) || !item.isItem || !item.HasScriptTrigger(7507)) return null;
	const section=String(item.sectionID).toLowerCase(), value=Number(item.morey), skill=Number(item.morex);
	if(statSections.includes(value) && section==="ember_stat_scroll_"+value) return {kind:"stat",value};
	if(section==="ember_transcendence_scroll" && Number.isInteger(skill) && skill>=0 && skill<AvailableCount() &&
		Number.isInteger(value) && value>=1 && value<=championScrollConfig.transcendence.maximumValue)
		return {kind:"transcendence",skill,value};
	return null;
}
function ScrollName(data)
{
	return data.kind==="stat"?"Stat Scroll (+"+data.value+" cap)":
		"Scroll of Transcendence: "+skillLabels[data.skill]+" +"+(data.value/10).toFixed(1);
}
function ConfigureTranscendence(item,skill,value)
{
	if(!ValidateObject(item) || String(item.sectionID).toLowerCase()!=="ember_transcendence_scroll") return false;
	item.morex=skill; item.morey=value;
	const data=ScrollData(item);
	if(!data) return false;
	item.name=ScrollName(data);
	item.isNewbie=false;
	item.Refresh();
	return true;
}
function onCreateDFN(item,objType)
{
	if(!ValidateObject(item) || !item.isItem) return;
	item.isNewbie=false;
	const data=ScrollData(item);
	if(data) item.name=ScrollName(data);
}
function onUseChecked(player,item)
{
	if(!InPack(player,item)) { if(Eligible(player)) player.SysMessage("Place a single scroll in your backpack first."); return false; }
	const data=ScrollData(item);
	if(!data || !Enabled(championScrollConfig[data.kind])) { player.SysMessage("This scroll is unavailable in this era."); return false; }
	player.socket.emberChampionScroll=String(item.serial);
	const confirmation=RandomNumber(100,1000000);
	player.socket.emberChampionScrollButton=confirmation;
	const g=new Gump;
	g.AddPage(0); g.AddBackground(0,0,420,165,5054);
	g.AddText(20,20,0,ScrollName(data));
	g.AddText(20,50,0,data.kind==="stat"?"Replace your previous stat-scroll bonus.":"Permanently increase your base skill.");
	g.AddText(20,76,0,"The scroll is consumed on successful use.");
	g.AddButton(20,112,4005,4007,1,0,confirmation); g.AddText(55,112,0,"Use scroll");
	g.AddButton(225,112,4005,4007,1,0,0); g.AddText(260,112,0,"Cancel");
	g.Send(player.socket); g.Free();
	return false;
}
function onGumpPress(socket,button,gumpData)
{
	if(!socket) return;
	if(button!==Number(socket.emberChampionScrollButton)) return;
	const serial=Number(socket.emberChampionScroll)||0;
	socket.emberChampionScroll=null;
	socket.emberChampionScrollButton=null;
	if(!serial) return;
	const player=socket.currentChar, item=CalcItemFromSer(serial);
	if(!InPack(player,item)) return;
	const data=ScrollData(item);
	if(!data || !Enabled(championScrollConfig[data.kind])) return;
	if(data.kind==="stat")
	{
		const old=Math.max(0,Math.min(25,Number(player.GetTag("EmberChampionStatBonus"))||0));
		if(data.value<=old) { player.SysMessage("Your existing stat-scroll bonus is already "+old+"."); return; }
		player.SetTag("EmberChampionStatBonus",data.value);
		item.Delete();
		player.UpdateStats(0);
		player.SysMessage("Your total stat cap increased by "+(data.value-old)+". Train normally to gain the additional stats.");
	}
	else
	{
		const key=skillKeys[data.skill], before=Number(player.baseskills[key]), cap=Number(player.skillCaps[key]);
		let total=0;
		for(let i=0;i<AvailableCount();i++) total+=Number(player.baseskills[skillKeys[i]])||0;
		const totalCap=Math.min(65535,Number(GetServerSetting("SKILLCAP"))+Math.max(0,Math.min(200,Number(player.GetTag("VeteranSkillCapBonus"))||0)));
		// Require room for the entire scroll; the ordinary native gain path handles hooks and GGS.
		if(player.skillLock[key]!==0 || !Number.isFinite(before) || !Number.isFinite(cap) || before+data.value>cap || total+data.value>totalCap)
		{ player.SysMessage("Set the skill to increase and make enough room under both skill caps first."); return; }
		player.AddSkill(data.skill,data.value,true);
		const gained=Number(player.baseskills[key])-before;
		if(gained<=0) { player.SysMessage("Your skill could not be increased. The scroll was not consumed."); return; }
		item.Delete();
		player.SysMessage(skillLabels[data.skill]+" increased by "+(gained/10).toFixed(1)+".");
	}
	player.SoundEffect(0x243,true); player.StaticEffect(0x375A,3,19);
}
function RollStatBonus()
{
	const choices=championScrollConfig.stat.weights.filter(row=>statSections.includes(row.bonus) && Number.isInteger(row.weight) && row.weight>0);
	if(!choices.length) return 0;
	let roll=RandomNumber(1,choices.reduce((sum,row)=>sum+row.weight,0));
	for(const row of choices) { roll-=row.weight; if(roll<=0) return row.bonus; }
	return 0;
}
function AwardStatScrolls(shrine,recipients)
{
	if(!Enabled(championScrollConfig.stat) || !ValidateObject(shrine) || shrine.worldnumber!==0) return;
	let serials; try { serials=JSON.parse(recipients); } catch(e) { return; }
	if(!Array.isArray(serials)) return;
	const list=serials.map(serial=>CalcCharFromSer(Number(serial))).filter(Eligible);
	for(let i=list.length-1;i>0;i--) { const j=RandomNumber(0,i); [list[i],list[j]]=[list[j],list[i]]; }
	if(!list.length) return;
	const count=Math.max(0,Math.min(100,Math.floor(championScrollConfig.stat.count)));
	for(let i=0;i<count;i++)
	{
		const player=list[i%list.length], bonus=RollStatBonus();
		if(!bonus) return;
		const section="ember_stat_scroll_"+bonus;
		const item=CreateDFNItem(player.socket,player,section,1,"ITEM",true);
		if(!ValidateObject(item)) continue;
		player.SysMessage("You earned a stat scroll (+"+bonus+").");
		TriggerEvent(8030,"DuplicateScroll",player,section,shrine);
	}
}
// Return 0 for no late-era reward, 1 for a 105 power scroll, 2 for a SoT.
function RollWaveReward(altar)
{
	const c=championScrollConfig.transcendence;
	if(!Enabled(c)) return 0;
	if(RandomNumber(1,10000)>Math.max(0,Math.min(100,c.chance))*100) return -1;
	return altar.worldnumber===0 && RandomNumber(1,100)>c.feluccaShare?1:2;
}
function AwardTranscendence(player,altar)
{
	const c=championScrollConfig.transcendence;
	if(!Enabled(c) || !Eligible(player) || !ValidateObject(altar)) return false;
	const skill=RandomNumber(0,AvailableCount()-1), range=altar.worldnumber===0?c.feluccaRange:c.otherRange;
	const value=RandomNumber(range[0],range[1]);
	const item=CreateDFNItem(player.socket,player,"ember_transcendence_scroll",1,"ITEM",true);
	if(!ValidateObject(item)) return false;
	if(!ConfigureTranscendence(item,skill,value)) { item.Delete(); return false; }
	player.SysMessage("You earned "+item.name+".");
	if(altar.worldnumber===0) TriggerEvent(8030,"DuplicateScroll",player,"ember_transcendence_scroll",altar,skill,value);
	return true;
}
