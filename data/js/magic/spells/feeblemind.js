/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 3: Feeblemind (script 603)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !TriggerEvent( 6005, "IsAosCombatEra" ))
		TriggerEvent( 6000, "CheckResist", caster, target, mSpell.circle );
	DoTempEffect( 0, sourceChar, target, 4, TriggerEvent( 6005, "IsAosCombatEra" ) ?
		TriggerEvent( 6000, "AosStatOffset", caster, target, 2, true, true ) : Math.round( caster.skills.magery / 100 ), 0, 0 );
}

