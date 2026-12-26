/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 36: Magic Reflection (script 636)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( TriggerEvent( 6005, "ToggleAosDefense", caster, caster, "AosMagicReflection" )) return;
	caster.magicReflect = true;
}

