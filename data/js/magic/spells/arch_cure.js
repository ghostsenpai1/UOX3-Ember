/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 25: Arch Cure (script 625)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CastAreaSpell", 25, mSpell, caster, targX, targY, targZ );
}

