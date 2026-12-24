/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 29: Greater Heal (script 629)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	target.Heal( Math.floor( caster.skills.magery / 30 ) + RandomNumber( 0, Math.floor( mSpell.baseDmg / 2 )), caster );
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

