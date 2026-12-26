/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 15: Protection (script 615)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !TriggerEvent( 6005, "ToggleAosDefense", caster, caster, "AosProtection" ))
		DoTempEffect( 0, sourceChar, target, 21, Math.floor( caster.skills.magery / 10 ), 0, 0 );
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

