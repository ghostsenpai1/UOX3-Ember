/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 38: Paralyze (script 638)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !TriggerEvent( 6000, "CheckResist", caster, target, 7 ))
	{
		DoTempEffect( 0, caster, target, 1, 0, 0, 0 );
	}
}

