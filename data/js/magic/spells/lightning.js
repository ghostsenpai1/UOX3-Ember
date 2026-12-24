/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 30: Lightning (script 630)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "ApplyDelayedSpellDamage", caster, sourceChar, target, mSpell, 31 );
}

