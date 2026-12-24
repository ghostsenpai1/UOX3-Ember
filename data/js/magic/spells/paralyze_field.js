/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 47: Paralyze Field (script 647)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CreateMagicField", caster, mSpell, 0x3967, targX, targY, targZ );
}

