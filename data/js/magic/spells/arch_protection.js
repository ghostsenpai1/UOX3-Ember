/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 26: Arch Protection (script 626)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CastAreaSpell", 26, mSpell, caster, targX, targY, targZ );
}

