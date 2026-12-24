/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 48: Reveal (script 648)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "RevealArea", caster, targX, targY, targZ );
}

