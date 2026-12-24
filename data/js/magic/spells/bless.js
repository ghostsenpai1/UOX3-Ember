/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 17: Bless (script 617)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	var blessAmount = Math.floor( caster.skills.magery / 100 );
	DoTempEffect( 0, sourceChar, target, 11, blessAmount, blessAmount, blessAmount );
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

