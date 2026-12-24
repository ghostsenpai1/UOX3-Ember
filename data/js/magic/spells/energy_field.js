/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 50: Energy Field (script 650)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CreateMagicField", caster, mSpell, 0x3946, targX, targY, targZ );
}

