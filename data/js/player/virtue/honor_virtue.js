// Honorable combat (SE). All transient combat state is kept in temporary tags.
const duration = [0,30000,90000,300000];
const pointCost = [0,400,600,1000];
const cooldown = 300000;
const contextTime = 40*60000;
function Active(p)
{
	return ValidateObject(p) && Number(p.GetTempTag("HonorTarget")) &&
		((Number(p.GetTempTag("HonorUntil"))-GetCurrentClock())|0)>0;
}
function StartTarget(p)
{
	if( ValidateObject(p) && p.socket && !p.dead && TriggerEvent(8020,"Virtue_Enabled",5) )
		p.socket.CustomTarget(0,"Choose an opponent to honor, or yourself to embrace Honor.");
}
function onCallback0(sock,target)
{
	const p=sock.currentChar;
	if( sock.GetByte(11)==255 || !ValidateObject(p) || p.dead || !TriggerEvent(8020,"Virtue_Enabled",5) ||
		!ValidateObject(target) || !target.isChar || !p.InRange(target,12) || !p.CanSee(target) ||
		p.worldnumber!=target.worldnumber || p.instanceID!=target.instanceID ) return;
	if(target.serial==p.serial)
	{
		const level=TriggerEvent(8020,"Virtue_GetLevel",p,5);
		if(!level || Number(p.GetTag("HonorNextUse"))>Date.now()) return p.SysMessage("You cannot embrace Honor yet.");
		const g=new Gump(); g.AddPage(0); g.AddBackground(0,0,300,125,5054);
		g.AddText(15,15,0,"Embrace Honor and spend virtue points?");
		g.AddButton(20,65,4005,4007,1,0,1); g.AddText(55,65,0,"Confirm");
		g.Send(sock); g.Free(); p.SetTempTag("HonorConfirm",String(Date.now()+60000)); return;
	}
	if( !target.npc || target.dead || target.tamed || target.isDispellable || target.innocent ||
		!target.vulnerable || target.health<target.maxhp || target.fame<=0 ) return p.SysMessage("That opponent cannot be honored.");
	const other=CalcCharFromSer(Number(target.GetTempTag("HonorSource"))||0);
	if( Active(other) && Number(other.GetTempTag("HonorTarget"))==target.serial ) return p.SysMessage("That opponent is already honored.");
	ClearHonor(p);
	p.SetTempTag("HonorTarget",target.serial);
	p.SetTempTag("HonorUntil",(GetCurrentClock()+contextTime)|0);
	p.SetTempTag("HonorPerfection",0);
	p.SetTempTag("HonorInitial",p.x+","+p.y+","+p.worldnumber+","+p.instanceID);
	target.SetTempTag("HonorSource",p.serial); target.SetTempTag("HonorTotal",0);
	target.SetTempTag("HonorCredit",0); target.SetTempTag("HonorFirst",0);
	if(!p.HasScriptTrigger(8031)) p.AddScriptTrigger(8031);
	p.SysMessage("You have declared honorable combat.");
}
function onGumpPress(sock,button)
{
	const p=sock.currentChar;
	if(!ValidateObject(p)) return;
	const expires=Number(p.GetTempTag("HonorConfirm"))||0; p.SetTempTag("HonorConfirm",null);
	if(button!=1 || expires<Date.now() || p.dead || !TriggerEvent(8020,"Virtue_Enabled",5) ||
		Number(p.GetTag("HonorNextUse"))>Date.now()) return;
	const level=TriggerEvent(8020,"Virtue_GetLevel",p,5);
	if(!level) return;
	TriggerEvent(8020,"Virtue_Atrophy",p,5,pointCost[level]);
	p.SetTempTag("HonorEmbraceUntil",(GetCurrentClock()+duration[level])|0);
	p.SetTag("HonorNextUse",String(Date.now()+duration[level]+cooldown));
	p.StartTimer(duration[level],1,8031);
	p.SysMessage("You have embraced Honor.");
}
function onTimer(p,id)
{
	if(id==1 && ValidateObject(p)) { p.SetTempTag("HonorEmbraceUntil",null); if(p.socket) p.SysMessage("Your embrace of Honor has ended."); }
}
function ClearHonor(p,all)
{
	if(!ValidateObject(p)) return;
	const target=CalcCharFromSer(Number(p.GetTempTag("HonorTarget"))||0);
	if(ValidateObject(target) && Number(target.GetTempTag("HonorSource"))==p.serial)
		for(const k of ["HonorSource","HonorTotal","HonorCredit","HonorFirst"]) target.SetTempTag(k,null);
	for(const k of ["HonorTarget","HonorUntil","HonorPerfection","HonorInitial","HonorConfirm"]) p.SetTempTag(k,null);
	if(all) { p.SetTempTag("HonorEmbraceUntil",null); p.KillJSTimer(1,8031); }
}
function RecordDamage(attacker,victim,amount)
{
	if(!TriggerEvent(8020,"Virtue_Enabled",5) || !ValidateObject(attacker) || !ValidateObject(victim) || amount<=0) return;
	// The opponent strikes first.
	if(Active(victim) && Number(victim.GetTempTag("HonorTarget"))==attacker.serial && !attacker.GetTempTag("HonorFirst"))
		attacker.SetTempTag("HonorFirst",1);
	const p=CalcCharFromSer(Number(victim.GetTempTag("HonorSource"))||0);
	if(!Active(p) || Number(p.GetTempTag("HonorTarget"))!=victim.serial) return;
	if(!victim.GetTempTag("HonorFirst")) victim.SetTempTag("HonorFirst",2);
	victim.SetTempTag("HonorTotal",Number(victim.GetTempTag("HonorTotal"))+amount);
	let credit=0;
	if(attacker.serial==p.serial)
		credit= (p.InRange(victim,1) || p.GetTempTag("HonorInitial")==p.x+","+p.y+","+p.worldnumber+","+p.instanceID) && victim.CanSee(p) ? amount : amount*0.8;
	else if(attacker.npc && ValidateObject(attacker.owner) && attacker.owner.serial==p.serial) credit=amount*0.8;
	victim.SetTempTag("HonorCredit",Number(victim.GetTempTag("HonorCredit"))+Math.floor(credit));
}
function onAttack(p,victim,hit)
{
	if(!TriggerEvent(8020,"Virtue_Enabled",5) || !Active(p) || !ValidateObject(victim) ||
		Number(p.GetTempTag("HonorTarget"))!=victim.serial || victim.dead) return true;
	const skill=Number(p.skills.bushido)||0;
	if(skill>=500)
	{
		const old=Number(p.GetTempTag("HonorPerfection"))||0;
		p.SetTempTag("HonorPerfection",Math.max(0,Math.min(100,old+(hit?Math.floor(skill/100):-25))));
	}
	return true;
}
function FinishHonor(victim)
{
	if(!ValidateObject(victim) || !TriggerEvent(8020,"Virtue_Enabled",5)) return;
	const p=CalcCharFromSer(Number(victim.GetTempTag("HonorSource"))||0);
	if(!Active(p) || p.dead || !p.socket || !p.InRange(victim,18) || p.worldnumber!=victim.worldnumber ||
		p.instanceID!=victim.instanceID || Number(p.GetTempTag("HonorTarget"))!=victim.serial) return;
	const total=Number(victim.GetTempTag("HonorTotal"))||0, credit=Number(victim.GetTempTag("HonorCredit"))||0;
	const perfection=Number(p.GetTempTag("HonorPerfection"))||0, first=Number(victim.GetTempTag("HonorFirst"));
	if(total>0 && credit>0)
	{
		const gain=Math.max(1,Math.min(200,Math.floor(victim.fame/100*credit/total*(credit==total&&first==1?1.5:0.9))));
		if(TriggerEvent(8020,"Virtue_GetValue",p,5)<=victim.fame)
			TriggerEvent(8020,"Virtue_Grant",p,5,gain,"Honor");
		victim.SetTempTag("HonorLootSource",p.serial);
		victim.SetTempTag("HonorLootLuck",Math.floor(perfection*perfection/10));
		const restore=Math.min(10,Math.floor(perfection*(victim.fame+5000)/25000));
		p.health=Math.min(p.maxhp,p.health+restore); p.mana=Math.min(p.maxmana,p.mana+restore); p.stamina=Math.min(p.maxstamina,p.stamina+restore);
	}
	ClearHonor(p);
}
