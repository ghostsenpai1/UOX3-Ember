/// <reference path="../../../definitions.d.ts" />
// @ts-check

function onUseChecked( player, anchor )
{
	return !TriggerEvent( 5800, "UseClassicQuestEncounterAnchor", player, anchor );
}

function onDamage( creature, attacker, damage )
{
	if( damage <= 0 || !ValidateObject( attacker )) return;
	const player = attacker.npc ? attacker.owner : attacker;
	if( ValidateObject( player ) && !player.npc && Number( creature.GetTag( "ClassicEncounterOwner" )) == player.serial )
		creature.SetTempTag( "ClassicEncounterEligible", player.serial );
}

function onDeath( creature, corpse )
{
	TriggerEvent( 5800, "ClassicQuestCorpseLoot", creature, corpse );
	return false;
}
