/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 40: Summon Creature (script 640)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( caster.skills.magery > 380 )
	{
		var randomSummon = SpawnNPC( "10000", targX, targY, targZ, caster.worldnumber, caster.instanceID, true );
		TriggerEvent( 6005, "FinishSummon", caster, randomSummon, true, true, Spells[40], null );
	}
}

