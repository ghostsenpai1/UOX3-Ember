// Champion challenge costs, by spawn rank. All amounts are virtue points.
const needed = [2500, 5000, 10000, 20000];
const cost = [2500, 5000, 7500, 10000];
const restartCost = 11000;
const rankGain = [40, 80, 120, 160];
const bossGain = 800;

function StartTarget(player)
{
	if( !ValidateObject(player) || player.dead || !player.socket || !TriggerEvent(8020,"Virtue_Enabled",4)) return;
	player.socket.CustomTarget(0,"Choose the champion altar you wish to challenge.");
}
function onCallback0(socket, altar)
{
	const player = socket.currentChar;
	if( socket.GetByte(11) == 255 || !ValidateObject(player) || player.dead || player.visible != 0 ||
		!TriggerEvent(8020,"Virtue_Enabled",4) || !ValidateObject(altar) || !altar.isItem ||
		!altar.HasScriptTrigger(7500) || !player.InRange(altar,14) || !player.CanSee(altar) ||
		player.worldnumber != altar.worldnumber || player.instanceID != altar.instanceID ) return;
	TriggerEvent(8020,"Virtue_WeeklyDecay",player,4,250);
	const active = !!altar.GetTag("spawnActive");
	const rank = Math.max(0, Math.min(3, Number(altar.GetTag("spawnStage")) - 1 || 0));
	const points = TriggerEvent(8020,"Virtue_GetValue",player,4);
	if( altar.GetTag("ValorAdvanced") || altar.GetTag("ChampionBossActive") )
		return player.SysMessage("This champion has already been challenged.");
	if( active ? points < needed[rank] : TriggerEvent(8020,"Virtue_GetLevel",player,4) != 3 )
		return player.SysMessage("You need more Valor to challenge this spawn.");
	if( TriggerEvent(7500,"ValorChallenge",altar,active) )
	{
		TriggerEvent(8020,"Virtue_Atrophy",player,4,active ? cost[rank] : restartCost);
		player.SysMessage("Your challenge has been heard.");
	}
}
function AwardValor(player, stage, boss)
{
	if( !TriggerEvent(8020,"Virtue_Enabled",4) || !ValidateObject(player) || player.npc || player.dead ) return;
	TriggerEvent(8020,"Virtue_WeeklyDecay",player,4,250);
	TriggerEvent(8020,"Virtue_Grant",player,4,boss ? bossGain : rankGain[Math.max(0,Math.min(3,stage-1))],"Valor");
}
