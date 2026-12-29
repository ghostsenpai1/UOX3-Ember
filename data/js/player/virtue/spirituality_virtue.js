// Publish 90 Spirituality, using real HP restoration and a finite damage shield.
const shieldHP=[0,50,100,200];
const shieldPercent=[0,5,10,20];
const cost=3200;
const maxGainPerHeal=50;
function StartTarget(p)
{
	if(!ValidateObject(p) || !p.socket || p.dead || !TriggerEvent(8020,"Virtue_Enabled",3)) return;
	if(TriggerEvent(8020,"Virtue_GetLevel",p,3)<1) return p.SysMessage("You must become a Seeker of Spirituality.");
	p.socket.CustomTarget(0,"Choose a living player or pet to embrace with Spirituality.");
}
function onCallback0(sock,target)
{
	const p=sock.currentChar;
	if(sock.GetByte(11)==255 || !ValidateObject(p) || p.dead || !ValidateObject(target) || !target.isChar || target.dead ||
		!TriggerEvent(8020,"Virtue_Enabled",3) || !p.InRange(target,10) || !p.CanSee(target) ||
		p.worldnumber!=target.worldnumber || p.instanceID!=target.instanceID ||
		(target.npc && !target.tamed && !target.isDispellable) || Number(target.GetTempTag("SpiritualityPool"))>0) return;
	const level=TriggerEvent(8020,"Virtue_GetLevel",p,3);
	if(!level) return;
	const old=CalcCharFromSer(Number(p.GetTempTag("SpiritualityTarget"))||0);
	if(ValidateObject(old) && Number(old.GetTempTag("SpiritualityPool"))>0 && Number(old.GetTempTag("SpiritualitySource"))==p.serial)
		return p.SysMessage("You already have an active Spirituality shield.");
	TriggerEvent(8020,"Virtue_Atrophy",p,3,cost);
	p.SetTempTag("SpiritualityTarget",target.serial);
	target.SetTempTag("SpiritualitySource",p.serial);
	target.SetTempTag("SpiritualityPool",shieldHP[level]);
	target.SetTempTag("SpiritualityReduction",shieldPercent[level]);
	if(target.socket) target.SysMessage("Your spirit has been embraced.");
	target.StaticEffect(0x376A,10,16);
}
function AwardHealing(healer,patient,amount)
{
	if(!TriggerEvent(8020,"Virtue_Enabled",3) || !ValidateObject(healer) || !ValidateObject(patient) ||
		healer.npc || patient.npc || healer.dead || !healer.socket || healer.serial==patient.serial ||
		healer.accountNum==patient.accountNum || amount<=0) return;
	TriggerEvent(8020,"Virtue_Grant",healer,3,Math.min(maxGainPerHeal,Math.floor(amount)),"Spirituality");
}
