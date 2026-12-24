/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 12: Harm (script 612)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	TriggerEvent( 6005, "ApplyDelayedSpellDamage", caster, sourceChar, target, mSpell, 29 );
}

