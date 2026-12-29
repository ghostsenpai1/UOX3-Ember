// Justice protection and scroll duplication. Relationships are session-only.
const scrollChance = [0,60,80,100];
const rejectDelay = 15 * 60000;
const offerLifetime = 60000;
function Eligible(player)
{
	return ValidateObject(player) && !player.npc && !player.dead && player.socket && player.worldnumber == 0 &&
		!player.criminal && !player.murderer;
}
function IsNearby(a,b)
{
	return a.worldnumber == b.worldnumber && a.instanceID == b.instanceID && a.InRange(b,14) && a.CanSee(b);
}
function StartTarget(player)
{
	if( !TriggerEvent(8020,"Virtue_Enabled",6) || !ValidateObject(player) || player.npc || !player.socket || player.dead ) return;
	if( player.GetTempTag("JusticeProtector") || ProtectedPlayers(player).length )
	{ player.socket.CustomTarget(0,"Choose yourself to end Justice protection, or a player to offer protection."); return; }
	if(!Eligible(player)) return;
	TriggerEvent(8020,"Virtue_WeeklyDecay",player,6,950);
	if( TriggerEvent(8020,"Virtue_GetLevel",player,6) < 1 ) return player.SysMessage("You must become a Seeker of Justice first.");
	if( Number(player.GetTag("JusticeRejectUntil")) > Date.now() ) return player.SysMessage("You must wait before offering protection again.");
	player.socket.CustomTarget(0,"Choose a player to protect, or yourself to cancel protection.");
}
function onCallback0(socket,target)
{
	const player = socket.currentChar;
	if( socket.GetByte(11)==255 || !TriggerEvent(8020,"Virtue_Enabled",6) || !ValidateObject(player) || !ValidateObject(target) || !target.isChar ) return;
	if( player.serial == target.serial ) { ClearProtection(player); player.SysMessage("Your protection relationships have ended."); return; }
	if( !Eligible(player) || !Eligible(target) || !IsNearby(player,target) || player.accountNum == target.accountNum ||
		player.GetTempTag("JusticeProtector") || target.GetTempTag("JusticeProtector") ||
		Number(target.GetTempTag("JusticeOfferUntil")) > Date.now() ||
		TriggerEvent(8020,"Virtue_GetLevel",player,6)<1 || Number(player.GetTag("JusticeRejectUntil")) > Date.now() ) return;
	target.SetTempTag("JusticeOffer",player.serial);
	target.SetTempTag("JusticeOfferUntil",String(Date.now()+offerLifetime));
	const g = new Gump();
	g.AddPage(0); g.AddBackground(0,0,330,145,5054);
	g.AddText(20,20,0,"Justice protection offered by " + player.name);
	g.AddButton(20,65,4005,4007,1,0,1); g.AddText(60,65,0,"Accept");
	g.AddButton(20,100,4005,4007,1,0,2); g.AddText(60,100,0,"Decline");
	g.Send(target.socket); g.Free();
}
function onGumpPress(socket,button)
{
	const target = socket.currentChar;
	if( !ValidateObject(target) ) return;
	const player = CalcCharFromSer(Number(target.GetTempTag("JusticeOffer"))||0);
	const expires = Number(target.GetTempTag("JusticeOfferUntil"))||0;
	target.SetTempTag("JusticeOffer",null); target.SetTempTag("JusticeOfferUntil",null);
	if( !ValidateObject(player) || Date.now()>expires ) return;
	if( button != 1 ) { player.SetTag("JusticeRejectUntil",String(Date.now()+rejectDelay)); if(player.socket) player.SysMessage("The offer was declined."); return; }
	if( !TriggerEvent(8020,"Virtue_Enabled",6) || !Eligible(player) || !Eligible(target) || !IsNearby(player,target) ||
		player.accountNum==target.accountNum || player.GetTempTag("JusticeProtector") || target.GetTempTag("JusticeProtector") ||
		TriggerEvent(8020,"Virtue_GetLevel",player,6)<1 ) return;
	target.SetTempTag("JusticeProtector",player.serial);
	const list = ProtectedPlayers(player); list.push(target.serial);
	player.SetTempTag("JusticeProtected",JSON.stringify(list));
	target.SysMessage("You are now protected by "+player.name+".");
	player.SysMessage("You are now protecting "+target.name+".");
}
function ProtectedPlayers(player)
{
	try { return JSON.parse(player.GetTempTag("JusticeProtected")||"[]"); } catch(e) { return []; }
}
function ClearProtection(player)
{
	if( !ValidateObject(player) ) return;
	for( const serial of ProtectedPlayers(player) )
	{
		const target = CalcCharFromSer(serial);
		if( ValidateObject(target) && Number(target.GetTempTag("JusticeProtector"))==player.serial )
		{ target.SetTempTag("JusticeProtector",null); if(target.socket) target.SysMessage("Your Justice protection has ended."); }
	}
	const protector = CalcCharFromSer(Number(player.GetTempTag("JusticeProtector"))||0);
	if( ValidateObject(protector) )
		protector.SetTempTag("JusticeProtected",JSON.stringify(ProtectedPlayers(protector).filter(s=>s!=player.serial)));
	for( const tag of ["JusticeProtected","JusticeProtector","JusticeOffer","JusticeOfferUntil"] ) player.SetTempTag(tag,null);
}
function AwardJustice(killer,victim)
{
	if( !TriggerEvent(8020,"Virtue_Enabled",6) || !ValidateObject(killer) || !ValidateObject(victim) ||
		killer.npc || killer.dead || !killer.socket || victim.npc || !victim.murderer || victim.worldnumber!=0 ||
		killer.worldnumber!=0 || killer.instanceID!=victim.instanceID || killer.accountNum==victim.accountNum ||
		killer.murderer || killer.criminal ) return;
	const now = Date.now(), key = "JusticeVictim" + victim.accountNum;
	if( Number(killer.GetTag(key)) > now || Number(victim.GetTag("JusticeNextAward")) > now ) return;
	let total=0;
	for(let i=0;i<58;i++) total += Number(victim.baseskills[i])||0;
	// Numeric skill access uses tenths. Prevent farming low-skill disposable characters.
	if(total<1000) return;
	TriggerEvent(8020,"Virtue_WeeklyDecay",killer,6,950);
	if( TriggerEvent(8020,"Virtue_Grant",killer,6,Math.floor(total/7),"Justice") )
	{
		const until=String(now+Math.max(1,Math.floor(total/1000))*60000);
		killer.SetTag(key,until); victim.SetTag("JusticeNextAward",until);
	}
}
function SameRegion(a,b)
{
	const area = p=>p.x<5120?0:p.y<2304?1:2;
	return a.worldnumber==b.worldnumber && a.instanceID==b.instanceID && area(a)==area(b);
}
function DuplicateScroll(player, section, altar, skill, value)
{
	if( !TriggerEvent(8020,"Virtue_Enabled",6) || !Eligible(player) || !ValidateObject(altar) || altar.worldnumber!=0 ) return;
	const protector = CalcCharFromSer(Number(player.GetTempTag("JusticeProtector"))||0);
	if( !Eligible(protector) || !SameRegion(player,protector) || !ProtectedPlayers(protector).includes(player.serial) ) return;
	TriggerEvent(8020,"Virtue_WeeklyDecay",protector,6,950);
	const chance=scrollChance[TriggerEvent(8020,"Virtue_GetLevel",protector,6)]||0;
	if( chance && RandomNumber(1,100)<=chance )
	{
		const scroll=CreateDFNItem(protector.socket,protector,section,1,"ITEM",true);
		if( ValidateObject(scroll) )
		{
			if(section==="ember_transcendence_scroll" && !TriggerEvent(7507,"ConfigureTranscendence",scroll,skill,value)) { scroll.Delete(); return; }
			protector.SysMessage("You have been rewarded for your dedication to Justice!");
		}
	}
}
