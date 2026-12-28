/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 16: Strength (script 616)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	DoTempEffect( 0, sourceChar, target, 8, TriggerEvent( 6005, "IsAosCombatEra" ) ?
		TriggerEvent( 6000, "AosStatOffset", caster, target, 0, false, true ) : Math.floor( caster.skills.magery / 100 ), 0, 0 );
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

