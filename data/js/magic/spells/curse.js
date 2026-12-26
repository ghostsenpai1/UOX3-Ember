/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 27: Curse (script 627)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	var curseAmount = Math.floor( caster.skills.magery / 100 );
	DoTempEffect( 0, caster, target, 12, curseAmount, curseAmount, curseAmount );
	if( TriggerEvent( 6005, "IsAosCombatEra" ) && !caster.npc && !target.npc )
		target.SetTag( "AosCurse", 1 );
}

