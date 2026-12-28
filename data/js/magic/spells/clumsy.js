/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 1: Clumsy (script 601)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	DoTempEffect( 0, sourceChar, target, 3, TriggerEvent( 6005, "IsAosCombatEra" ) ?
		TriggerEvent( 6000, "AosStatOffset", caster, target, 1, true, true ) : Math.round( caster.skills.magery / 100 ), 0, 0 );
}

