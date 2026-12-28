/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 8: Weaken (script 608)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	DoTempEffect( 0, sourceChar, target, 5, TriggerEvent( 6005, "IsAosCombatEra" ) ?
		TriggerEvent( 6000, "AosStatOffset", caster, target, 0, true, true ) : Math.floor( caster.skills.magery / 100 ), 0, 0 );
}

