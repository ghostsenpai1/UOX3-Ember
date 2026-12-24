/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 54: Mass Dispel (script 654)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CastAreaSpell", 54, mSpell, caster, targX, targY, targZ );
}

