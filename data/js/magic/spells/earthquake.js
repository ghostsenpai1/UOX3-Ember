/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 57: Earthquake (script 657)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CastAreaSpell", 57, mSpell, caster, caster.x, caster.y, caster.z );
}

