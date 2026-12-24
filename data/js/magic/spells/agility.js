/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 9: Agility (script 609)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	DoTempEffect( 0, sourceChar, target, 6, Math.floor( caster.skills.magery / 100 ), 0, 0 );
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

