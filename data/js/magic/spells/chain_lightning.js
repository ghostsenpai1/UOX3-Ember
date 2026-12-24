/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 49: Chain Lightning (script 649)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CastAreaSpell", 49, mSpell, caster, targX, targY, targZ );
}

