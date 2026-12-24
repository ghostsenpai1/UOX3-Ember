/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 41: Dispel (script 641)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "DispelCharacter", caster, target );
}

