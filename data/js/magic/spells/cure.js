/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 11: Cure (script 611)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	target.SetPoisoned( 0, 0, caster );
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

