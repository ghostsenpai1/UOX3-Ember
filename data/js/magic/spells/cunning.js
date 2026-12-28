/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 10: Cunning (script 610)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	DoTempEffect( 0, sourceChar, target, 7, TriggerEvent( 6005, "IsAosCombatEra" ) ?
		TriggerEvent( 6000, "AosStatOffset", caster, target, 2, false, true ) : Math.floor( caster.skills.magery / 100 ), 0, 0 );
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

