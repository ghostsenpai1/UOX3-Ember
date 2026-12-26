/// <reference path="../../../definitions.d.ts" />
// @ts-check
// Hits all nearby characters when they attack with their axe

/** @type { ( attacker: Character, defender: Character, hitStatus: boolean, hitLoc: number, damageDealt: number ) => void } */
function onAttack( pAttacker, pDefender, hitStatus, hitLoc, damageDealt )
{
	if( !hitStatus || !ValidateObject( pAttacker ) || !ValidateObject( pDefender ) || pAttacker.dead )
		return;

	// Keep the primary target excluded until every nearby target has been visited.
	pAttacker.SetTempTag( "pDefenderSerial", ( pDefender.serial ).toString() );
	try
	{
		AreaCharacterFunction( "HitNearbyTargets", pAttacker, 1 );
	}
	finally
	{
		pAttacker.SetTempTag( "pDefenderSerial", null );
	}
}

function HitNearbyTargets( pAttacker, targChar )
{
	if( !ValidateObject( pAttacker ) || !ValidateObject( targChar ) || pAttacker == targChar )
		return false;

	if( !targChar.vulnerable || targChar.aitype == 17 || targChar.visible > 2 )
		return false;

	var defenderSerial = parseInt( pAttacker.GetTempTag( "pDefenderSerial" ), 10 );
	if( targChar.serial == defenderSerial || !pAttacker.CanSee( targChar ))
		return false;

	if( !targChar.dead && ( targChar.npc || targChar.socket != null ))
	{
		//DoStaticEffect( targChar.x, targChar.y, targChar.z, 0x372a, 0x9, 0x0a, false );
		targChar.SoundEffect( 0x0201, true );

		var damage = pAttacker.attack;
		targChar.Damage( damage, 1, pAttacker, false );
	}
}
