/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 28: Fire Field (script 628)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "CreateMagicField", caster, mSpell, 0x398c, targX, targY, targZ );
}

