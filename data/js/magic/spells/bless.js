/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 17: Bless (script 617)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	var blessAmount = Math.floor( caster.skills.magery / 100 );
	if( TriggerEvent( 6005, "IsAosCombatEra" ))
		DoTempEffect( 0, sourceChar, target, 11,
			TriggerEvent( 6000, "AosStatOffset", caster, target, 0, false, true ),
			TriggerEvent( 6000, "AosStatOffset", caster, target, 1, false, false ),
			TriggerEvent( 6000, "AosStatOffset", caster, target, 2, false, false ));
	else
		DoTempEffect( 0, sourceChar, target, 11, blessAmount, blessAmount, blessAmount );
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

