/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 24: Wall of Stone (script 624)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CreateMagicField", caster, mSpell, 0x0080, targX, targY, targZ );
}

