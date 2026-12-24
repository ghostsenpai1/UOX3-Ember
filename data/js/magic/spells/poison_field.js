/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 39: Poison Field (script 639)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CreateMagicField", caster, mSpell, 0x3915, targX, targY, targZ );
}

