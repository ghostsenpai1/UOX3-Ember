/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 6: Night Sight (script 606)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	DoTempEffect( 0, sourceChar, target, 2, 0, 0, 0 );
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

