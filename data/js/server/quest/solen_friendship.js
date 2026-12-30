/// <reference path="../../../definitions.d.ts" />
// @ts-check

// Only ordinary members of the already-defined Solen races have this script.
// Infiltrators retain their usual hostile AI.
function SolenSide( creature )
{
	if( !ValidateObject( creature ) || !creature.race ) return "";
	return creature.race.id == 31 ? "black" : creature.race.id == 32 ? "red" : "";
}

function SolenResponsiblePlayer( creature )
{
	if( !ValidateObject( creature )) return null;
	if( !creature.npc ) return creature;
	return ValidateObject( creature.owner ) && !creature.owner.npc ? creature.owner : null;
}

function onAICombatTarget( solen, target )
{
	if( !TriggerEvent( 5801, "ClassicQuestEraEnabled" )) return -1;
	const player = SolenResponsiblePlayer( target );
	const side = SolenSide( solen );
	if( side && ValidateObject( player ) && player.GetTag( "SolenFriendship" ) == side ) return 0;
	return -1; // Preserve the normal native AI selection for other targets.
}

function onDamage( solen, attacker, damage )
{
	if( damage <= 0 || !TriggerEvent( 5801, "ClassicQuestEraEnabled" )) return true;
	const player = SolenResponsiblePlayer( attacker );
	const side = SolenSide( solen );
	if( side && ValidateObject( player ) && player.GetTag( "SolenFriendship" ) == side )
	{
		player.SetTag( "SolenFriendship", null );
		if( player.socket ) player.socket.SysMessage( "You have lost the friendship of the Solen." );
	}
	return true;
}
